<template>
  <div class="me-page" :class="{ 'me-page--active': active }" data-me-theme="dark">
    <div class="me-page__nav">
      <PageSurface :items="items" current="me" :busy="busy" :surface="false" @navigate="$emit('navigate', $event)" />
    </div>

    <div class="me-shell">
      <!-- 01 首屏扉页名片 -->
      <header class="me-hero">
        <div class="me-hero__copy">
          <p class="me-eyebrow">{{ profile.hero.eyebrow }}</p>
          <h1 class="me-hero__title">
            <span class="me-hero__name">{{ profile.hero.name }}</span>
            <span class="me-hero__signature" lang="ja-Latn">{{ profile.hero.signature }}</span>
          </h1>

          <div class="me-hero__meta">
            <span class="me-status">
              <span class="me-status__mark" aria-hidden="true"></span>
              {{ profile.hero.status }}
            </span>
          </div>
        </div>
      </header>

      <!-- 02 关于我 -->
      <section class="me-block" aria-labelledby="me-about-heading">
        <div class="me-block__head">
          <span class="me-block__index">{{ profile.about.index }}</span>
          <h2 id="me-about-heading" class="me-block__title">{{ profile.about.title }}</h2>
          <span class="me-block__sub">{{ profile.about.subtitle }}</span>
        </div>

        <div class="me-about">
          <div class="me-about__text">
            <p v-for="paragraph in profile.about.paragraphs" :key="paragraph">{{ paragraph }}</p>
          </div>

          <dl class="me-keywords" aria-label="个人关键词">
            <div v-for="keyword in profile.about.keywords" :key="keyword.id" class="me-keywords__row">
              <dt class="me-keywords__label">{{ keyword.label }}</dt>
              <dd class="me-keywords__desc">{{ keyword.desc }}</dd>
            </div>
          </dl>
        </div>
      </section>

      <!-- 03 SukinaKoto 兴趣志 -->
      <section class="me-block" aria-labelledby="me-interests-heading">
        <div class="me-block__head">
          <span class="me-block__index">{{ profile.interests.index }}</span>
          <h2 id="me-interests-heading" class="me-block__title">{{ profile.interests.title }}</h2>
          <span class="me-block__sub">{{ profile.interests.subtitle }}</span>
        </div>

        <div class="me-interests">
          <article v-for="interest in profile.interests.items" :key="interest.id" class="me-column">
            <span class="me-column__eyebrow">{{ interest.category }}</span>
            <h3 class="me-column__title">
              <span class="me-column__title-text">{{ interest.title }}</span>
            </h3>
            <p class="me-column__desc">{{ interest.desc }}</p>
            <div class="me-column__tags">
              <span v-for="tag in interest.tags" :key="tag" class="me-tag">{{ tag }}</span>
            </div>
          </article>
        </div>
      </section>

      <!-- 04 技能概览 -->
      <section class="me-block" aria-labelledby="me-exp-heading">
        <div class="me-block__head">
          <span class="me-block__index">{{ profile.experience.index }}</span>
          <h2 id="me-exp-heading" class="me-block__title">{{ profile.experience.title }}</h2>
          <span class="me-block__sub">{{ profile.experience.subtitle }}</span>
        </div>

        <div class="me-skills">
          <div v-for="group in profile.experience.skillGroups" :key="group.id" class="me-skill-group">
            <h3 class="me-skill-group__label">{{ group.label }}</h3>
            <ul class="me-skill-group__list">
              <li v-for="skill in group.items" :key="skill" class="me-tag">{{ skill }}</li>
            </ul>
          </div>
        </div>
      </section>

      <!-- 05 联系方式与社交入口 -->
      <section class="me-block me-block--contact" aria-labelledby="me-contact-heading">
        <div class="me-block__head">
          <span class="me-block__index">{{ profile.contacts.index }}</span>
          <h2 id="me-contact-heading" class="me-block__title">{{ profile.contacts.title }}</h2>
          <span class="me-block__sub">{{ profile.contacts.subtitle }}</span>
        </div>

        <p class="me-contact__note">{{ profile.contacts.note }}</p>

        <div class="me-contact__list">
          <template v-for="contact in profile.contacts.items" :key="contact.id">
            <a
              v-if="contact.actionType === 'link' && isSafeExternalUrl(contact.href)"
              :href="contact.href"
              target="_blank"
              rel="noopener noreferrer"
              class="me-contact-row"
            >
              <span class="me-contact-row__label">{{ contact.label }}</span>
              <span class="me-contact-row__value">{{ contact.value }}</span>
              <span class="me-contact-row__action">{{ contact.hint }} <span>↗</span></span>
            </a>

            <button
              v-else
              type="button"
              class="me-contact-row"
              :class="{ 'me-contact-row--copied': copiedId === contact.id }"
              @click="handleCopyContact(contact)"
            >
              <span class="me-contact-row__label">{{ contact.label }}</span>
              <span class="me-contact-row__value">{{ contact.value }}</span>
              <span class="me-contact-row__action">
                {{ copiedId === contact.id ? '已复制 ✓' : contact.hint }}
              </span>
            </button>
          </template>
        </div>
      </section>

      <div class="me-footer">
        <button type="button" class="me-footer__back" @click="$emit('back')">← 返回导航页</button>
        <IcpFooter inline />
      </div>
    </div>

    <MeDesktopPet v-if="active && !busy" :avatar-src="profile.hero.avatarSrc" />
  </div>
</template>

<script setup>
import PageSurface from '@/components/PageSurface.vue'
import IcpFooter from '@/components/IcpFooter.vue'
import MeDesktopPet from '@/views/portal/MeDesktopPet.vue'
import { useMeProfile } from '@/composables/useMeProfile'

defineProps({
  items: { type: Array, required: true },
  active: { type: Boolean, default: false },
  busy: { type: Boolean, default: false }
})

defineEmits(['navigate', 'back'])

const { profile, copiedId, copyContactValue } = useMeProfile()

/** 仅允许 http/https 外链，避免异常协议注入 */
function isSafeExternalUrl(url) {
  return typeof url === 'string' && /^https?:\/\//i.test(url)
}

function handleCopyContact(contact) {
  void copyContactValue(contact.id, contact.value)
}
</script>

<style lang="scss" scoped>
@use '@/styles/me-section.scss';
</style>
