/**
 * generate-spell-formulas.cjs
 * 
 * Reads every champion's DDragon tooltip placeholders and CDragon bin.json
 * spell data (DataValues + mSpellCalculations + DDragon effect vectors)
 * to auto-generate spellFormulas.json for ALL champions (including Passive scaling stats).
 * 
 * Usage: node scripts/generate-spell-formulas.cjs
 */

const fs = require('fs');
const path = require('path');

// Parse command line arguments for --patch
const args = process.argv.slice(2);
let patchVersion = 'latest';
const patchIdx = args.indexOf('--patch');
if (patchIdx !== -1 && args[patchIdx + 1]) {
  patchVersion = args[patchIdx + 1];
}
const outputPatchName = patchVersion;

let DDRAGON_DIR = '';
let OUTPUT_FILE = '';
const OUT_DIR = fs.existsSync(path.join(__dirname, '..', 'public', 'cdragon', 'champions'))
  ? path.join(__dirname, '..', 'public', 'cdragon', 'champions')
  : path.join(__dirname, '..', 'public', 'out', 'champions');
const DEFAULT_OUTPUT_FILE = path.join(__dirname, '..', 'public', 'data', 'spellFormulas.json');

// Stat coefficient type mapping
const STAT_MAP = {
  0: 'totalAp',    // default AP
  1: 'bonusAd',
  2: 'totalAd',
  3: 'bonusHp',
  4: 'totalHp',
  5: 'armor',
  6: 'magicResist',
  7: 'attackSpeed',
  11: 'abilityHaste',
  12: 'bonusHp',     // bonus HP scaling (e.g. Aatrox E EVampHPRatio)
  15: 'totalAp',
  18: 'lifesteal',
  20: 'totalAd',
};

function getStatName(mStat) {
  if (mStat === undefined || mStat === null) return 'totalAp';
  return STAT_MAP[mStat] || `stat_${mStat}`;
}

function roundVal(v) {
  return Math.round(v * 1000000) / 1000000;
}

function addBaseValues(target, source) {
  if (!target || target.length === 0) return source;
  if (!source || source.length === 0) return target;
  const maxLen = Math.max(target.length, source.length);
  const res = [];
  for (let i = 0; i < maxLen; i++) {
    const tVal = target[i] !== undefined ? target[i] : (target[target.length - 1] ?? 0);
    const sVal = source[i] !== undefined ? source[i] : (source[source.length - 1] ?? 0);
    res.push(roundVal(tVal + sVal));
  }
  return res;
}

function parseFormulaPart(part, result, isPercent, dataValuesMap, allCalcs, ddSpell) {
  if (!part || !part.__type) return;

  switch (part.__type) {
    case 'ByCharLevelInterpolationCalculationPart':
    case 'ByCharLevelFormulaCalculationPart': {
      if (Array.isArray(part.values) && part.values.length > 0) {
        const mult = isPercent ? (part.values[0] > 1 ? 1 : 100) : 1;
        const newVals = part.values.slice(0, 18).map(v => roundVal(v * mult));
        result.base = addBaseValues(result.base, newVals);
      } else {
        const startVal = part.mStartValue !== undefined ? part.mStartValue : (part.mLevel1Value || 0);
        const endVal = part.mEndValue !== undefined ? part.mEndValue : startVal;
        const arr = [];
        const mult = isPercent ? 100 : 1;
        for (let l = 1; l <= 18; l++) {
          const val = startVal + (endVal - startVal) * ((l - 1) / 17);
          arr.push(roundVal(val * mult));
        }
        result.base = addBaseValues(result.base, arr);
      }
      break;
    }

    case 'ByCharLevelBreakpointsCalculationPart': {
      let val = part.mLevel1Value || 0;
      const breakpoints = part.mBreakpoints || [];
      const arr = [];
      const mult = isPercent ? 100 : 1;
      for (let l = 1; l <= 18; l++) {
        const bp = breakpoints.find(b => b.mLevel === l);
        if (bp) val += (bp.mAdditionalBonusAtThisLevel || 0);
        arr.push(roundVal(val * mult));
      }
      result.base = addBaseValues(result.base, arr);
      break;
    }

    case 'NamedDataValueCalculationPart':
    case 'BuffCounterByNamedDataValueCalculationPart': {
      const dvName = part.mDataValue;
      if (dvName) {
        const vals = dataValuesMap[dvName.toLowerCase()];
        if (vals && vals.length > 0) {
          const rankVals = vals.slice(1, 6);
          const mult = isPercent ? (vals[0] > 1 ? 1 : 100) : 1;
          if (rankVals.length > 0) {
            result.base = addBaseValues(result.base, rankVals.map(v => roundVal(v * mult)));
          } else {
            result.base = addBaseValues(result.base, [roundVal(vals[0] * mult)]);
          }
        }
      }
      break;
    }

    case 'BuffCounterByCoefficientCalculationPart': {
      if (part.mCoefficient !== undefined) {
        result.base = addBaseValues(result.base, [roundVal(part.mCoefficient * (isPercent ? 100 : 1))]);
      }
      break;
    }

    case 'NumberCalculationPart': {
      if (part.mNumber !== undefined) {
        const mult = isPercent ? (part.mNumber > 1 ? 1 : 100) : 1;
        result.base = addBaseValues(result.base, [roundVal(part.mNumber * mult)]);
      }
      break;
    }

    case 'StatByCoefficientCalculationPart': {
      const ratio = part.mCoefficient || 0;
      const stat = getStatName(part.mStat);
      if (ratio !== 0) {
        if (stat === 'charLevel') {
          const arr = [];
          for (let l = 1; l <= 18; l++) arr.push(roundVal(l * ratio));
          result.base = addBaseValues(result.base, arr);
        } else {
          result.scalings.push({ ratio: roundVal(ratio), stat });
        }
      }
      break;
    }
    
    case 'StatByNamedDataValueCalculationPart': {
      const dvName = part.mDataValue;
      const stat = getStatName(part.mStat);
      if (dvName) {
        const vals = dataValuesMap[dvName.toLowerCase()];
        if (vals && vals.length > 0) {
          const mult = vals[0];
          if (stat === 'charLevel') {
            const arr = [];
            for (let l = 1; l <= 18; l++) arr.push(roundVal(l * mult));
            result.base = addBaseValues(result.base, arr);
          } else {
            const rankVals = vals.slice(1, 6);
            if (rankVals.length > 0) {
              const allSame = rankVals.every(v => Math.abs(v - rankVals[0]) < 0.0001);
              if (allSame) {
                result.scalings.push({ ratio: roundVal(rankVals[0]), stat });
              } else {
                result.scalings.push({ ratio: rankVals.map(v => roundVal(v)), stat });
              }
            } else {
              result.scalings.push({ ratio: roundVal(mult), stat });
            }
          }
        }
      }
      break;
    }
    
    case 'StatBySubPartCalculationPart': {
      const stat = getStatName(part.mStat);
      if (part.mSubpart) {
        if (part.mSubpart.__type === 'ByCharLevelBreakpointsCalculationPart') {
          let val = part.mSubpart.mLevel1Value || 0;
          const breakpoints = part.mSubpart.mBreakpoints || [];
          const arr = [];
          for (let l = 1; l <= 18; l++) {
            const bp = breakpoints.find(b => b.mLevel === l);
            if (bp) val += (bp.mAdditionalBonusAtThisLevel || 0);
            arr.push(roundVal(val));
          }
          result.scalings.push({ ratio: arr, stat });
        } else if (part.mSubpart.mDataValue) {
          const subDvName = part.mSubpart.mDataValue;
          const vals = dataValuesMap[subDvName.toLowerCase()];
          if (vals && vals.length > 0) {
            const rankVals = vals.slice(1, 6);
            if (rankVals.length > 0) {
              const allSame = rankVals.every(v => Math.abs(v - rankVals[0]) < 0.0001);
              result.scalings.push({
                ratio: allSame ? roundVal(rankVals[0]) : rankVals.map(v => roundVal(v)),
                stat
              });
            } else {
              result.scalings.push({ ratio: roundVal(vals[0]), stat });
            }
          }
        } else if (part.mSubpart.mCoefficient) {
          result.scalings.push({ ratio: roundVal(part.mSubpart.mCoefficient), stat });
        }
      }
      break;
    }

    case 'EffectValueCalculationPart': {
      const idx = part.mEffectIndex !== undefined ? part.mEffectIndex : part.mEffectValueIndex;
      if (idx !== undefined && ddSpell && ddSpell.effect && ddSpell.effect[idx]) {
        const effArr = ddSpell.effect[idx];
        if (Array.isArray(effArr) && effArr.length > 0) {
          const rankVals = effArr.slice(0, 5).map(v => roundVal(v * (isPercent ? 100 : 1)));
          result.base = addBaseValues(result.base, rankVals);
        }
      }
      break;
    }

    case 'ProductOfSubPartsCalculationPart':
    case 'SumOfSubPartsCalculationPart':
    case 'ClampSubPartsCalculationPart': {
      const subparts = part.mSubparts || [part.mPart1, part.mPart2, part.mPart3].filter(Boolean);
      for (const sub of subparts) {
        parseFormulaPart(sub, result, isPercent, dataValuesMap, allCalcs, ddSpell);
      }
      break;
    }

    default:
      break;
  }
}

function parseCalculation(calcName, calcDef, dataValuesMap, allCalcs, ddSpell = null) {
  if (!calcDef) return null;
  
  const result = { base: [], scalings: [], type: 'magic' };
  const isPercent = calcDef.mDisplayAsPercent === true;

  if (calcDef.__type === 'GameCalculationModified') {
    const refCalcName = calcDef.mModifiedGameCalculation;
    if (refCalcName && allCalcs[refCalcName]) {
      const baseCalc = parseCalculation(refCalcName, allCalcs[refCalcName], dataValuesMap, allCalcs, ddSpell);
      if (baseCalc) {
        let mult = 1;
        if (typeof calcDef.mMultiplier === 'number') {
          mult = calcDef.mMultiplier;
        } else if (calcDef.mMultiplier?.mDataValue) {
          const multiplierDV = calcDef.mMultiplier.mDataValue;
          const multValues = dataValuesMap[multiplierDV?.toLowerCase()];
          if (multValues && multValues.length > 0) {
            mult = multValues[0];
          }
        }
        baseCalc.base = baseCalc.base.map(v => roundVal(v * mult));
        baseCalc.scalings = (baseCalc.scalings || []).map(s => ({
          ...s,
          ratio: Array.isArray(s.ratio)
            ? s.ratio.map(r => roundVal(r * mult))
            : roundVal(s.ratio * mult)
        }));
        if (isPercent) {
          baseCalc.type = 'status';
        }
        return baseCalc;
      }
    }
    return null;
  }

  if (calcDef.__type === 'GameCalculationConditional') {
    const refCalcName = calcDef.mDefaultCalculation || calcDef.mConditionalCalculation;
    if (refCalcName && allCalcs[refCalcName]) {
      return parseCalculation(refCalcName, allCalcs[refCalcName], dataValuesMap, allCalcs, ddSpell);
    }
    return null;
  }

  const parts = calcDef.mFormulaParts || [];
  for (const part of parts) {
    parseFormulaPart(part, result, isPercent, dataValuesMap, allCalcs, ddSpell);
  }

  // Handle top-level multiplier for any calculation
  if (calcDef.mMultiplier) {
    let mult = 1;
    if (typeof calcDef.mMultiplier === 'number') {
      mult = calcDef.mMultiplier;
    } else if (calcDef.mMultiplier.mNumber !== undefined) {
      mult = calcDef.mMultiplier.mNumber;
    } else if (calcDef.mMultiplier.mDataValue) {
      const multiplierDV = calcDef.mMultiplier.mDataValue;
      const multValues = dataValuesMap[multiplierDV?.toLowerCase()];
      if (multValues && multValues.length > 0) {
        mult = multValues[0];
      }
    }
    result.base = result.base.map(v => roundVal(v * mult));
    result.scalings = (result.scalings || []).map(s => ({
      ...s,
      ratio: Array.isArray(s.ratio)
        ? s.ratio.map(r => roundVal(r * mult))
        : roundVal(s.ratio * mult)
    }));
  }

  if (result.base.length > 0 || result.scalings.length > 0) {
    if (isPercent) {
      result.type = 'status';
    }
    return result;
  }
  return null;
}

function processChampion(champId, champDataInput = null) {
  const champFormulas = {};
  const folderName = champId.toLowerCase();
  
  let champData = champDataInput;
  if (!champData) {
    const ddragonFile = path.join(DDRAGON_DIR, `${champId}.json`);
    if (fs.existsSync(ddragonFile)) {
      const ddragonData = JSON.parse(fs.readFileSync(ddragonFile, 'utf8'));
      champData = ddragonData.data[champId];
    }
  }
  if (!champData) return null;
  
  const binFile = path.join(OUT_DIR, folderName, 'data', `${folderName}.bin.json`);
  let binData = null;
  if (fs.existsSync(binFile)) {
    try {
      binData = JSON.parse(fs.readFileSync(binFile, 'utf8'));
    } catch (e) {}
  }
  
  // Collect champion-wide DataValues & Calculations across all spells
  const globalDvMap = {};
  const globalCalcsMap = {};
  if (binData) {
    for (const [k, obj] of Object.entries(binData)) {
      const spell = obj?.mSpell || (obj?.DataValues ? obj : null);
      if (!spell) continue;

      if (spell.DataValues) {
        for (const dv of spell.DataValues) {
          if (dv.name && dv.values) {
            globalDvMap[dv.name.toLowerCase()] = dv.values;
          }
        }
      }
      if (spell.mSpellCalculations) {
        for (const [calcName, calcDef] of Object.entries(spell.mSpellCalculations)) {
          globalCalcsMap[calcName.toLowerCase()] = calcDef;
        }
      }
    }
  }

  if (binData) {
    // 1. Locate PASSIVE spell strictly via mCharacterPassiveSpell / passiveSpell
    const passiveFormulas = {};
    let passiveSpellKey = null;

    for (const [k, obj] of Object.entries(binData)) {
      if (obj.mCharacterPassiveSpell) {
        passiveSpellKey = obj.mCharacterPassiveSpell;
        break;
      }
      if (obj.passiveSpell) {
        passiveSpellKey = obj.passiveSpell;
        break;
      }
    }

    const passiveObjKeys = new Set();
    if (passiveSpellKey) {
      const targetLower = passiveSpellKey.toLowerCase();
      const targetBaseName = targetLower.split('/').pop();
      for (const k of Object.keys(binData)) {
        const kLower = k.toLowerCase();
        if (kLower === targetLower || kLower.endsWith('/' + targetBaseName)) {
          passiveObjKeys.add(k);
        }
      }
    }

    if (passiveObjKeys.size === 0) {
      for (const [k, obj] of Object.entries(binData)) {
        const spell = obj?.mSpell || (obj?.DataValues ? obj : null);
        if (!spell) continue;
        const objName = (obj.ObjectName || '').toLowerCase();
        const keyLower = k.toLowerCase();

        if ((keyLower.includes('passiveability/') && !keyLower.endsWith('passiveability')) || (objName.endsWith('passive') && !objName.includes('attack'))) {
          passiveObjKeys.add(k);
        }
      }
    }

    for (const pKey of passiveObjKeys) {
      const obj = binData[pKey];
      const spell = obj?.mSpell || (obj?.DataValues ? obj : null);
      if (!spell) continue;

      const dataValues = spell.DataValues || [];
      const calculations = spell.mSpellCalculations || {};

      const dvMap = {};
      for (const dv of dataValues) {
        if (dv.name && dv.values) {
          dvMap[dv.name.toLowerCase()] = dv.values;
        }
      }

      for (const [calcName, calcDef] of Object.entries(calculations)) {
        if (calcName.startsWith('{')) continue; // Skip raw hash keys
        const parsed = parseCalculation(calcName, calcDef, { ...globalDvMap, ...dvMap }, calculations);
        if (parsed && (parsed.base.length > 0 || parsed.scalings.length > 0)) {
          // If base is all 0s but scalings exist, check if there's level base scaling
          const allZeroBase = parsed.base.length > 0 && parsed.base.every(v => v === 0);
          if (!allZeroBase || parsed.scalings.length > 0) {
            passiveFormulas[calcName] = parsed;
          }
        }
      }

      // Filter key DataValues for passive (only if not already covered by a calculation)
      if (dataValues.length > 0) {
        for (const dv of dataValues) {
          if (!dv.name || !dv.values || dv.values.length === 0) continue;
          if (dv.name.startsWith('{')) continue;
          const nameLower = dv.name.toLowerCase();
          
          // Skip redundant ratio DataValues if calculation already has ratios
          if (nameLower.endsWith('ratio') || nameLower.endsWith('percent')) continue;

          if (nameLower.includes('damage') || nameLower.includes('heal') || nameLower.includes('cooldown') || nameLower.includes('shield')) {
            const vals = dv.values.slice(1, 6).filter(v => typeof v === 'number');
            if (vals.length > 0) {
              const allSame = vals.every(v => Math.abs(v - vals[0]) < 0.0001);
              if (!passiveFormulas[dv.name]) {
                passiveFormulas[dv.name] = {
                  base: allSame ? [roundVal(vals[0])] : vals.map(v => roundVal(v)),
                  type: nameLower.includes('cooldown') ? 'magic' : 'status'
                };
              }
            }
          }
        }
      }
    }

    if (Object.keys(passiveFormulas).length > 0) {
      champFormulas['passive'] = passiveFormulas;
    }
  }

  // Extract ACTIVE SPELLS (Q, W, E, R)
  for (let i = 0; i < champData.spells.length; i++) {
    const ddSpell = champData.spells[i];
    const spellId = ddSpell.id;
    
    const placeholderMatches = ddSpell.tooltip.match(/\{\{\s*([^}]+?)\s*\}\}/g);
    if (!placeholderMatches || placeholderMatches.length === 0) continue;
    
    const placeholders = placeholderMatches
      .map(m => m.replace(/\{\{\s*|\s*\}\}/g, '').trim())
      .filter(p => !['spellmodifierdescriptionappend', 'specialabilityoverride', 'spellmodifierdescription'].includes(p.toLowerCase()));
    
    if (placeholders.length === 0) continue;
    
    let mSpell = null;
    let dataValues = [];
    let calculations = {};
    const dvMap = {};

    if (binData) {
      const spellKey = Object.keys(binData).find(k => {
        const parts = k.split('/');
        return parts.length >= 4 && 
               parts[0] === 'Characters' &&
               parts[2] === 'Spells' &&
               parts[parts.length - 1].toLowerCase() === spellId.toLowerCase();
      });
      
      if (spellKey && binData[spellKey]?.mSpell) {
        mSpell = binData[spellKey].mSpell;
        dataValues = mSpell.DataValues || [];
        calculations = mSpell.mSpellCalculations || {};
        
        for (const dv of dataValues) {
          if (dv.name && dv.values) {
            dvMap[dv.name.toLowerCase()] = dv.values;
          }
        }
      }
    }
    
    const spellFormula = {};
    
    for (const placeholder of placeholders) {
      let cleanName = placeholder.replace(/\*[\d.-]+/g, '').trim();
      cleanName = cleanName.replace(/\.\d+$/g, '').trim();

      const hasMultiplier = placeholder.includes('*');
      let multiplier = 1;
      if (hasMultiplier) {
        const multMatch = placeholder.match(/\*([\d.-]+)/);
        if (multMatch) multiplier = parseFloat(multMatch[1]);
      }
      
      if (spellFormula[placeholder]) continue;

      let targetName = cleanName;
      if (cleanName.includes(':')) {
        targetName = cleanName.split(':').pop().trim();
      } else if (cleanName.includes('.')) {
        targetName = cleanName.split('.').pop().trim();
      }

      const candidateKeys = [
        cleanName.toLowerCase(),
        targetName.toLowerCase(),
        `calc_${cleanName.toLowerCase()}`,
        `calc_${targetName.toLowerCase()}`,
        cleanName.toLowerCase().replace(/^calc_/, ''),
        targetName.toLowerCase().replace(/^calc_/, '')
      ];
      
      // 1. Check mSpellCalculations in local spell or global map
      let calcKey = Object.keys(calculations).find(k => candidateKeys.includes(k.toLowerCase())) ||
                    Object.keys(globalCalcsMap).find(k => candidateKeys.includes(k.toLowerCase()));
      
      if (!calcKey) {
        const cleanLower = cleanName.toLowerCase();
        calcKey = Object.keys(calculations).find(k => k.toLowerCase().includes(cleanLower) || cleanLower.includes(k.toLowerCase())) ||
                  Object.keys(globalCalcsMap).find(k => k.toLowerCase().includes(cleanLower) || cleanLower.includes(k.toLowerCase()));
      }

      const calcObj = calcKey ? (calculations[calcKey] || globalCalcsMap[calcKey]) : null;
      if (calcKey && calcObj) {
        const parsed = parseCalculation(calcKey, calcObj, { ...globalDvMap, ...dvMap }, calculations, ddSpell);
        if (parsed) {
          if (multiplier !== 1) {
            parsed.base = parsed.base.map(v => roundVal(v * multiplier));
            parsed.scalings = (parsed.scalings || []).map(s => ({
              ...s,
              ratio: Array.isArray(s.ratio)
                ? s.ratio.map(r => roundVal(r * multiplier))
                : roundVal(s.ratio * multiplier)
            }));
          }
          if (parsed.scalings && parsed.scalings.length === 0) delete parsed.scalings;
          spellFormula[placeholder] = parsed;
          continue;
        }
      }
      
      // 2. Check DataValues in local spell or global map
      const dvKey = Object.keys(dvMap).find(k => candidateKeys.includes(k.toLowerCase())) ||
                    Object.keys(globalDvMap).find(k => candidateKeys.includes(k.toLowerCase()));
      if (dvKey) {
        const vals = dvMap[dvKey] || globalDvMap[dvKey];
        let rankVals = vals.slice(1, 6).map(v => roundVal(v * multiplier));
        if (rankVals.length > 0) {
          const allSame = rankVals.every(v => Math.abs(v - rankVals[0]) < 0.0001);
          const formula = {
            base: allSame ? [rankVals[0]] : rankVals,
            type: 'status'
          };
          spellFormula[placeholder] = formula;
          continue;
        }
      }

      // 3. Check mMaxAmmo & mAmmoRechargeTime in mSpell
      if (mSpell) {
        const isMaxAmmoKey = /^(maxammo|maximumcharges|maxpacks|maximumtraps|maximumammo|maxcharges|maxstacks)$/i.test(cleanName);
        const isRechargeKey = /^(ammorechargetime|ammorechargeratetooltip|chargecooldown|ammorecharge)$/i.test(cleanName);

        if (isMaxAmmoKey && mSpell.mMaxAmmo && Array.isArray(mSpell.mMaxAmmo)) {
          let rankVals = mSpell.mMaxAmmo.slice(0, 5).map(v => roundVal(v * multiplier));
          const allSame = rankVals.every(v => Math.abs(v - rankVals[0]) < 0.0001);
          spellFormula[placeholder] = {
            base: allSame ? [rankVals[0]] : rankVals,
            type: 'status'
          };
          continue;
        }

        if (isRechargeKey && mSpell.mAmmoRechargeTime && Array.isArray(mSpell.mAmmoRechargeTime)) {
          let rankVals = mSpell.mAmmoRechargeTime.slice(0, 5).filter(v => v > 0).map(v => roundVal(v * multiplier));
          if (rankVals.length === 0) rankVals = mSpell.mAmmoRechargeTime.slice(1, 6).map(v => roundVal(v * multiplier));
          const allSame = rankVals.every(v => Math.abs(v - rankVals[0]) < 0.0001);
          spellFormula[placeholder] = {
            base: allSame ? [rankVals[0]] : rankVals,
            type: 'status'
          };
          continue;
        }
      }

      // 4. Fallback: DDragon effect[N] vector (e.g. e1, e2, e3...)
      const eMatch = cleanName.match(/^e([0-9]+)$/i);
      if (eMatch) {
        const effIndex = parseInt(eMatch[1], 10);
        if (ddSpell.effect && ddSpell.effect[effIndex]) {
          const effArr = ddSpell.effect[effIndex];
          if (Array.isArray(effArr) && effArr.length > 0) {
            let rankVals = effArr.slice(0, 5).map(v => roundVal(v * multiplier));
            const allSame = rankVals.every(v => Math.abs(v - rankVals[0]) < 0.0001);
            
            const scalings = [];
            if (ddSpell.vars) {
              ddSpell.vars.forEach(v => {
                let stat = 'totalAp';
                if (v.link === 'bonusattackdamage') stat = 'bonusAd';
                else if (v.link === 'attackdamage') stat = 'totalAd';
                else if (v.link === 'bonushealth') stat = 'bonusHp';
                else if (v.link === 'health') stat = 'totalHp';
                else if (v.link === 'spelldamage') stat = 'totalAp';
                
                const coeff = Array.isArray(v.coeff) ? v.coeff[0] : v.coeff;
                if (coeff) {
                  scalings.push({ ratio: roundVal(coeff * multiplier), stat });
                }
              });
            }

            const formula = {
              base: allSame ? [rankVals[0]] : rankVals,
              type: 'magic'
            };
            if (scalings.length > 0) formula.scalings = scalings;
            spellFormula[placeholder] = formula;
            continue;
          }
        }
      }

      // 5. Fallback: DDragon vars (e.g. {{ a1 }}, {{ f1 }})
      if (ddSpell.vars) {
        const varMatch = ddSpell.vars.find(v => v.key && v.key.toLowerCase() === cleanName.toLowerCase());
        if (varMatch) {
          let stat = 'totalAp';
          if (varMatch.link === 'bonusattackdamage') stat = 'bonusAd';
          else if (varMatch.link === 'attackdamage') stat = 'totalAd';
          else if (varMatch.link === 'bonushealth') stat = 'bonusHp';
          else if (varMatch.link === 'health') stat = 'totalHp';

          const coeff = Array.isArray(varMatch.coeff) ? varMatch.coeff[0] : varMatch.coeff;
          spellFormula[placeholder] = {
            base: [0],
            scalings: [{ ratio: roundVal((coeff || 0) * multiplier), stat }],
            type: 'magic'
          };
          continue;
        }
      }

      // 6. Fallback: f1, f2, f3 DataValues index fallback
      const fMatch = cleanName.match(/^f([0-9]+)$/i);
      if (fMatch && dataValues.length > 0) {
        const fIndex = parseInt(fMatch[1], 10) - 1;
        if (dataValues[fIndex] && dataValues[fIndex].values) {
          let rankVals = dataValues[fIndex].values.slice(1, 6).map(v => roundVal(v * multiplier));
          const allSame = rankVals.every(v => Math.abs(v - rankVals[0]) < 0.0001);
          spellFormula[placeholder] = {
            base: allSame ? [rankVals[0]] : rankVals,
            type: 'status'
          };
          continue;
        }
      }
    }
    
    if (Object.keys(spellFormula).length > 0) {
      champFormulas[spellId] = spellFormula;
    }
  }
  
  if (Object.keys(champFormulas).length > 0) {
    return champFormulas;
  }
  return null;
}

const https = require('https');

function downloadJson(url) {
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      if (res.statusCode !== 200) {
        reject(new Error(`Failed to load ${url}, status: ${res.statusCode}`));
        return;
      }
      let rawData = '';
      res.on('data', (chunk) => { rawData += chunk; });
      res.on('end', () => {
        try {
          resolve(JSON.parse(rawData));
        } catch (e) {
          reject(e);
        }
      });
    }).on('error', (err) => {
      reject(err);
    });
  });
}

async function main() {
  console.log('Generating spellFormulas.json for all champions (spells + passive)...\n');
  
  if (patchVersion === 'latest') {
    try {
      console.log('Fetching latest version from Riot API...');
      const versions = await downloadJson('https://ddragon.leagueoflegends.com/api/versions.json');
      const validVersions = versions.filter((v) => /^\d+\.\d+\.\d+$/.test(v));
      if (validVersions.length > 0) {
        patchVersion = validVersions[0];
        console.log(`Latest patch version resolved: ${patchVersion}`);
      }
    } catch (e) {
      const latestJson = path.join(__dirname, '..', 'public', 'ddragon', 'latest.json');
      let fallback = null;
      if (fs.existsSync(latestJson)) {
        try { fallback = JSON.parse(fs.readFileSync(latestJson, 'utf8')).patch; } catch {}
      }
      if (!fallback) {
        const ddBase = path.join(__dirname, '..', 'public', 'ddragon');
        if (fs.existsSync(ddBase)) {
          const dirs = fs.readdirSync(ddBase).filter(d => /^\d+\.\d+\.\d+$/.test(d));
          dirs.sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
          if (dirs.length > 0) fallback = dirs[0];
        }
      }
      let latestJsonPatch = null;
      try {
        const latestFile = path.join(__dirname, '..', 'public', 'ddragon', 'latest.json');
        if (fs.existsSync(latestFile)) {
          latestJsonPatch = JSON.parse(fs.readFileSync(latestFile, 'utf8')).patch;
        }
      } catch {}
      patchVersion = fallback || latestJsonPatch;
      console.warn(`Failed to fetch latest patch version from Riot API, falling back to local patch: ${patchVersion}`);
    }
  }

  const DDRAGON_BASE = path.join(__dirname, '..', 'public', 'ddragon');
  const DDRAGON_FULL = path.join(DDRAGON_BASE, patchVersion, 'championFull.json');
  DDRAGON_DIR = path.join(DDRAGON_BASE, patchVersion, 'data', 'en_US', 'champion');
  OUTPUT_FILE = path.join(__dirname, '..', 'public', 'data', `spellFormulas-${patchVersion}.json`);

  let championNames = [];
  let useCDN = false;
  let localFullData = null;

  if (fs.existsSync(DDRAGON_FULL)) {
    try {
      console.log(`Loading champions directly from local ${DDRAGON_FULL}...`);
      localFullData = JSON.parse(fs.readFileSync(DDRAGON_FULL, 'utf8')).data;
      championNames = Object.keys(localFullData);
    } catch (e) {
      console.warn(`Failed to parse local championFull.json:`, e.message);
    }
  }

  if (championNames.length === 0 && fs.existsSync(DDRAGON_DIR)) {
    const champFiles = fs.readdirSync(DDRAGON_DIR).filter(f => f.endsWith('.json'));
    championNames = champFiles.map(f => f.replace('.json', ''));
  } else if (championNames.length === 0) {
    console.log(`Local DDragon files not found. Fetching champion list from Riot CDN for patch ${patchVersion}...`);
    useCDN = true;
    try {
      const listData = await downloadJson(`https://ddragon.leagueoflegends.com/cdn/${patchVersion}/data/en_US/champion.json`);
      championNames = Object.keys(listData.data);
    } catch (e) {
      console.error('Failed to download champion list from CDN:', e.message);
      // Fallback: use directory names in OUT_DIR
      if (fs.existsSync(OUT_DIR)) {
        championNames = fs.readdirSync(OUT_DIR)
          .filter(f => fs.statSync(path.join(OUT_DIR, f)).isDirectory())
          // Capitalize first letter as fallback
          .map(f => f.charAt(0).toUpperCase() + f.slice(1));
      }
    }
  }

  const allFormulas = {};
  let successCount = 0;
  let failCount = 0;
  let totalSpells = 0;
  let totalPassives = 0;
  
  for (const champId of championNames) {
    try {
      let champData = localFullData ? localFullData[champId] : null;
      if (!champData && useCDN) {
        const champDDragon = await downloadJson(`https://ddragon.leagueoflegends.com/cdn/${patchVersion}/data/en_US/champion/${champId}.json`);
        champData = champDDragon.data[champId];
      }
      
      const formulas = processChampion(champId, champData);
      if (formulas) {
        allFormulas[champId] = formulas;
        const spellCount = Object.keys(formulas).filter(k => k !== 'passive').length;
        totalSpells += spellCount;
        if (formulas['passive']) totalPassives++;
        successCount++;
      } else {
        failCount++;
      }
    } catch (e) {
      failCount++;
    }
  }
  
  // Make sure output folder exists
  const parentDir = path.dirname(OUTPUT_FILE);
  if (!fs.existsSync(parentDir)) {
    fs.mkdirSync(parentDir, { recursive: true });
  }

  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(allFormulas, null, 2));
  // Write to default fallback path too
  fs.writeFileSync(DEFAULT_OUTPUT_FILE, JSON.stringify(allFormulas, null, 2));

  console.log(`========================================`);
  console.log(`Champions mapped: ${successCount}`);
  console.log(`Total spells mapped: ${totalSpells}`);
  console.log(`Total passives mapped: ${totalPassives}`);
  console.log(`Output: ${OUTPUT_FILE}`);
}

main().catch(err => {
  console.error('Fatal error running generator:', err);
  process.exit(1);
});
