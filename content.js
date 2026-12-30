(function () {
  'use strict';

  let enabled = true;
  let adWasShowing = false;

  chrome.storage.local.get({ enabled: true }, (res) => {
    enabled = res.enabled;
    dispatchToggle(enabled);
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.enabled) {
      enabled = changes.enabled.newValue;
      dispatchToggle(enabled);
    }
  });

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg && msg.type === 'toggle') {
      enabled = !!msg.enabled;
      dispatchToggle(enabled);
    }
  });

  function dispatchToggle(val) {
    window.dispatchEvent(new CustomEvent('__ytmab_toggle', { detail: { enabled: val } }));
  }

  window.addEventListener('__ytmab_ad_stripped', () => {
    chrome.runtime.sendMessage({ type: 'adBlocked' });
  });

  const SKIP_SELECTORS = [
    '.ytp-ad-skip-button',
    '.ytp-ad-skip-button-modern',
    '.ytp-skip-ad-button',
    '.ytp-ad-skip-button-container button',
    '.ytp-ad-skip-button-slot button',
    '.ytp-skip-button-modern'
  ];

  const HIDE_SELECTORS = [
    'ytmusic-mealbar-promo-renderer',
    'ytmusic-statement-banner-renderer',
    'yt-mealbar-promo-renderer',
    '.ytp-ad-overlay-container',
    '.ytp-ad-overlay-slot',
    '.ytp-ad-image-overlay',
    '.ytp-ad-text-overlay',
    '.ytp-ad-module',
    '.ytp-ad-player-overlay-layout',
    'ytmusic-popup-container tp-yt-paper-dialog[has-ad]'
  ];

  function clickSkipButtons() {
    for (const sel of SKIP_SELECTORS) {
      document.querySelectorAll(sel).forEach((btn) => {
        try {
          btn.click();
        } catch (error) {
          // ignore browser-specific click errors
        }
      });
    }
  }

  function removeAdElements() {
    for (const sel of HIDE_SELECTORS) {
      document.querySelectorAll(sel).forEach((el) => el.remove());
    }
  }

  function isAdShowing() {
    const body = document.body;
    if (!body) return false;

    if (body.classList.contains('ad-showing') || body.classList.contains('ad-interrupting')) {
      return true;
    }

    const playerBar = document.querySelector('ytmusic-player-bar');
    if (playerBar && playerBar.hasAttribute('ad-showing')) return true;

    const player = document.querySelector('#movie_player, ytmusic-player');
    if (player && player.classList && (player.classList.contains('ad-showing') || player.classList.contains('ad-interrupting'))) {
      return true;
    }

    return !!document.querySelector('.ytp-ad-player-overlay, .ytp-ad-skip-button-modern, .ytp-ad-skip-button');
  }

  function fastForwardAd(video) {
    if (!video.duration || !isFinite(video.duration) || video.duration <= 0) return;
    if (video.currentTime < video.duration - 0.5) {
      video.currentTime = Math.max(0, video.duration - 0.1);
    }
  }

  function handleAdPlayback() {
    const video = document.querySelector('video');
    if (!video) return;

    const showing = isAdShowing();
    if (showing) {
      video.muted = true;
      fastForwardAd(video);
      try {
        video.playbackRate = 16;
      } catch (error) {
        // ignore if the browser disallows rate changes
      }
      clickSkipButtons();
      if (!adWasShowing) {
        chrome.runtime.sendMessage({ type: 'adBlocked' });
      }
    } else {
      if (video.muted) video.muted = false;
      if (video.playbackRate !== 1) {
        try {
          video.playbackRate = 1;
        } catch (error) {
          // ignore if the browser disallows rate changes
        }
      }
    }

    adWasShowing = showing;
  }

  function tick() {
    if (!enabled) return;
    handleAdPlayback();
    removeAdElements();
  }

  const observer = new MutationObserver(tick);

  function start() {
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'ad-showing', 'ad-interrupting', 'has-ad']
    });

    setInterval(tick, 250);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();