<template>
  <footer class="icp-footer" :class="{ 'icp-footer--light': light, 'icp-footer--inline': inline }">
    <a href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer">赣ICP备2026031952号-1</a>
  </footer>
</template>

<script setup>
defineProps({
  light: { type: Boolean, default: false },
  inline: { type: Boolean, default: false }
})
</script>

<style lang="scss" scoped>
.icp-footer {
  position: absolute;
  z-index: 5;
  left: 50%;
  bottom: max(6px, env(safe-area-inset-bottom));
  transform: translateX(-50%);
  text-align: center;
  line-height: 1.4;
  white-space: nowrap;

  a {
    display: inline-block;
    padding: 2px 6px;
    border-radius: 3px;
    color: rgb(236 234 244 / 62%);
    font: 400 11px/1.4 system-ui, sans-serif;
    letter-spacing: 0.03em;
    text-decoration: none;
    text-shadow: 0 1px 3px rgb(0 0 0 / 78%);
    transition: color 160ms ease;

    &:hover {
      color: #fff;
    }

    &:focus-visible {
      outline: 2px solid #cbb5e4;
      outline-offset: 2px;
    }
  }
}

.icp-footer--light a {
  color: rgb(55 50 62 / 58%);
  text-shadow: none;

  &:hover {
    color: #151218;
  }

  &:focus-visible {
    outline-color: #655171;
  }
}

.icp-footer--inline {
  position: static;
  transform: none;
  padding: 28px 16px 4px;

  a {
    color: rgb(181 189 215 / 62%);
    text-shadow: none;

    &:hover {
      color: var(--hong-blog-accent);
    }

    &:focus-visible {
      outline-color: var(--hong-blog-accent);
    }
  }
}

@media (prefers-reduced-motion: reduce) {
  .icp-footer a {
    transition: none;
  }
}
</style>
