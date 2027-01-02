<template>
  <div
    class="bg-[#0b0f17] text-[#f1f5f9] min-h-dvh flex flex-col font-sans selection:bg-cyan-500/30 selection:text-cyan-200"
  >
    <a
      href="#main-content"
      class="visually-hidden fixed top-2 left-2 z-[60] px-3 py-2 rounded-lg bg-cyan-400 text-slate-950 text-xs font-extrabold shadow-lg"
    >
      Skip to main content
    </a>

    <!-- HEADER (Content-driven responsive navbar with native popover fallback) -->
    <header
      ref="headerEl"
      class="site-header"
      :class="{ 'is-wide': isWide, 'is-measuring': isMeasuring }"
    >
      <div ref="innerEl" class="header-inner">
        <!-- Brand -->
        <router-link
          to="/"
          aria-label="LoL Simulator — Home"
          class="site-brand flex items-center gap-2 sm:gap-2.5 rounded-lg focus-visible:outline-2 text-left no-underline min-w-0"
        >
          <span
            aria-hidden="true"
            class="min-h-8 min-w-8 px-1.5 rounded-lg bg-linear-to-tr from-cyan-500 to-blue-600 flex items-center justify-center font-bold text-xs sm:text-sm tracking-wider shadow-md shadow-cyan-500/20 text-white shrink-0"
          >
            LoL
          </span>
          <span class="hidden sm:flex flex-col leading-tight min-w-0">
            <span class="text-sm font-semibold tracking-wide text-white truncate">
              LoL Simulator
            </span>
            <span class="text-xs text-cyan-400/90 font-mono truncate">
              Patch {{ ddragonStore.latestPatchVersion || 'latest' }} · Real Data
            </span>
          </span>
        </router-link>

        <!-- Primary Navigation (Single semantic tree for narrow popover & wide inline) -->
        <nav class="site-nav" aria-label="Primary">
          <button
            type="button"
            class="menu-button"
            popovertarget="site-menu"
            popovertargetaction="toggle"
            aria-controls="site-menu"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              width="18"
              height="18"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
            >
              <line x1="4" y1="7" x2="20" y2="7" />
              <line x1="4" y1="12" x2="20" y2="12" />
              <line x1="4" y1="17" x2="20" y2="17" />
            </svg>
            <span>Menu</span>
          </button>

          <ul ref="menuEl" id="site-menu" class="site-menu" popover="auto">
            <li>
              <router-link
                to="/"
                class="site-nav-link"
                @click="closeCollapsedMenu"
              >
                <span aria-hidden="true">🛠️</span>
                <span>Draft &amp; Workshop</span>
              </router-link>
            </li>
            <li>
              <router-link
                to="/calculator"
                class="site-nav-link"
                @click="closeCollapsedMenu"
              >
                <span aria-hidden="true">⚔️</span>
                <span>Damage Calculator</span>
              </router-link>
            </li>
            <li>
              <router-link
                to="/helia"
                data-testid="nav-helia"
                data-accent="emerald"
                class="site-nav-link"
                @click="closeCollapsedMenu"
              >
                <span aria-hidden="true">🌿</span>
                <span>Heal Calculator</span>
              </router-link>
            </li>
            <li>
              <router-link
                to="/bloodletter"
                data-testid="nav-bloodletter"
                data-accent="rose"
                class="site-nav-link"
                @click="closeCollapsedMenu"
              >
                <span aria-hidden="true">🩸</span>
                <span>Magic Pen Study</span>
              </router-link>
            </li>
            <li>
              <router-link
                to="/armor-pen"
                data-testid="nav-armor-pen"
                data-accent="amber"
                class="site-nav-link"
                @click="closeCollapsedMenu"
              >
                <span aria-hidden="true">🎯</span>
                <span>Armor Pen Study</span>
              </router-link>
            </li>
            <li>
              <router-link
                to="/adc-first-item"
                data-testid="nav-adc-first-item"
                data-accent="violet"
                class="site-nav-link"
                @click="closeCollapsedMenu"
              >
                <span aria-hidden="true">🏹</span>
                <span>Kraken &amp; BotRK</span>
              </router-link>
            </li>
            <li>
              <router-link
                to="/seraphine"
                data-testid="nav-seraphine"
                data-accent="rose"
                class="site-nav-link"
                @click="closeCollapsedMenu"
              >
                <span aria-hidden="true">🎤</span>
                <span>Seraphine Lab</span>
              </router-link>
            </li>
          </ul>
        </nav>

        <!-- Patch Selector -->
        <div class="flex items-center">
          <PatchSelector />
        </div>
      </div>
    </header>

    <!-- GLOBAL DDRAGON ERROR BANNER (suppressed on '/' when ChampionSelectionGrid shows its own alert) -->
    <div
      v-if="showGlobalDDragonError"
      role="alert"
      data-testid="global-ddragon-error"
      class="w-full border-b border-rose-800/60 bg-rose-950/85 text-rose-100"
    >
      <div
        class="max-w-[1520px] mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3"
      >
        <p class="text-sm font-medium min-w-0">
          {{ ddragonError }}
        </p>
        <button
          type="button"
          :disabled="ddragonIsLoading"
          @click="ddragonStore.loadData()"
          class="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-60 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer shrink-0"
        >
          Retry
        </button>
      </div>
    </div>

    <!-- CONTENT PANELS -->
    <main id="main-content" tabindex="-1" class="grow flex flex-col min-h-0 w-full">
      <router-view />
    </main>
  </div>
</template>

<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import PatchSelector from '@/components/PatchSelector.vue'
import { useDDragonStore } from '@/stores/ddragon'
import { useDraftStore } from '@/stores/draft'

const route = useRoute()
const ddragonStore = useDDragonStore()
const draftStore = useDraftStore()
const { error: ddragonError, isLoading: ddragonIsLoading } = storeToRefs(ddragonStore)
const { activeCustomizerSlot } = storeToRefs(draftStore)

const showGlobalDDragonError = computed(
  () =>
    Boolean(ddragonError.value) &&
    (route.name !== 'workshop' || Boolean(activeCustomizerSlot.value)),
)

const headerEl = ref<HTMLElement | null>(null)
const innerEl = ref<HTMLElement | null>(null)
const menuEl = ref<HTMLUListElement | null>(null)
const isWide = ref(false)
const isMeasuring = ref(false)

let lastHeaderWidth = 0
let resizeObserver: ResizeObserver | null = null
let rafId: number | null = null
let pendingSyncRafId: number | null = null

const scheduleSyncNavLayout = () => {
  if (pendingSyncRafId !== null) { return }
  pendingSyncRafId = requestAnimationFrame(() => {
    pendingSyncRafId = null
    syncNavLayout()
  })
}

const closeCollapsedMenu = () => {
  const menu = menuEl.value
  if (!isWide.value && menu && typeof menu.hidePopover === 'function') {
    try {
      if (menu.matches(':popover-open')) { menu.hidePopover() }
    } catch {
      // Ignore if popover is not open or unsupported
    }
  }
}

const syncNavLayout = () => {
  const header = headerEl.value
  const inner = innerEl.value
  const menu = menuEl.value
  if (!((header && inner ) && menu)) { return }

  const currentWidth = header.clientWidth
  // When collapsed, only remeasure if the header actually grew to avoid thrashing on shrink
  if (!isWide.value && lastHeaderWidth > 0 && currentWidth <= lastHeaderWidth) {
    lastHeaderWidth = currentWidth
    return
  }
  lastHeaderWidth = currentWidth

  let wasOpen = false
  try {
    wasOpen = !isWide.value && menu.matches(':popover-open')
  } catch {
    wasOpen = false
  }

  isMeasuring.value = true
  header.classList.add('is-measuring', 'is-wide')
  menu.removeAttribute('popover')

  const fitsInline = inner.scrollWidth <= inner.clientWidth + 1
  isWide.value = fitsInline

  if (!fitsInline) {
    header.classList.remove('is-wide')
    menu.setAttribute('popover', 'auto')
    if (wasOpen && typeof menu.showPopover === 'function') {
      try {
        menu.showPopover()
      } catch {
        // Ignore if already open
      }
    }
  }

  if (rafId !== null) { cancelAnimationFrame(rafId) }
  rafId = requestAnimationFrame(() => {
    rafId = null
    isMeasuring.value = false
    header.classList.remove('is-measuring')
  })
}

onMounted(() => {
  ddragonStore.loadData()
  syncNavLayout()

  if (typeof ResizeObserver !== 'undefined' && headerEl.value) {
    resizeObserver = new ResizeObserver(() => {
      scheduleSyncNavLayout()
    })
    resizeObserver.observe(headerEl.value)
  }
})

onBeforeUnmount(() => {
  if (rafId !== null) { cancelAnimationFrame(rafId) }
  if (pendingSyncRafId !== null) { cancelAnimationFrame(pendingSyncRafId) }
  resizeObserver?.disconnect()
})
</script>
