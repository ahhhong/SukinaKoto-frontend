/**
 * Me 页面个人资料配置（最小实现版）。
 * 所有展示文案集中在此处，字段按语义拆分，便于后续直接替换为真实信息、接入后端或作为 AI 分身知识源。
 *
 * @param {string} [baseUrl] 静态资源根路径
 */
export function buildMeProfile(baseUrl = '/') {
  const root = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`

  return Object.freeze({
    /** 01 首屏个人名片 */
    hero: {
      eyebrow: '04 / ME',
      name: 'Hong',
      signature: 'SukinaKoto',
      avatarSrc: `${root}me/avatar.png`,
      avatarAlt: 'SukinaKoto 像素电脑头像',
      status: '持续构建个人数字花园中'
    },

    /** 02 关于我 */
    about: {
      index: '01',
      title: 'About',
      subtitle: '关于我',
      paragraphs: [
        '你好，欢迎来到 SukinaKoto。我是一名热爱用工程与视觉表达想法的开发者，平时写 Java 后端，也喜欢打磨精致的 Vue 前端交互体验。',
        '这个站点最初只是想给自己留一块不被算法打扰的自留地：记录技术沉淀、收纳喜欢的作品，也希望以后能把这里做成一个可以随时对话的个人空间。'
      ],
      keywords: [
        { id: 'kw-1', label: '长期主义', desc: '慢一点没关系，但每一步都算数' },
        { id: 'kw-2', label: '细节控', desc: '相信克制的留白与顺滑的动效' },
        { id: 'kw-3', label: '保持好奇', desc: '在技术之外持续吸收故事与音乐' }
      ]
    },

    /** 03 SukinaKoto 兴趣志 */
    interests: {
      index: '02',
      title: 'SukinaKoto',
      subtitle: '喜欢的物事',
      items: [
        {
          id: 'anime',
          category: 'ANIME',
          title: '动画与番剧',
          desc: '偏爱细腻的人物情绪、日常治愈与具有作者风格的演出画面。',
          tags: ['京都动画', '日常系', '氛围感']
        },
        {
          id: 'music',
          category: 'MUSIC',
          title: '音乐与原声',
          desc: '写代码时离不开 Lo-Fi、日系摇滚和影视/动画原声带。',
          tags: ['J-Pop', 'OST', '深夜歌单']
        },
        {
          id: 'reading',
          category: 'READING',
          title: '阅读与随笔',
          desc: '喜欢技术书籍之外的散文、轻小说和设计类杂志排版。',
          tags: ['技术写作', '散文', '排版美学']
        },
        {
          id: 'craft',
          category: 'CRAFT',
          title: '数字造物',
          desc: '热衷把零散的想法做成完整可用的小工具、个人站点与交互实验。',
          tags: ['个人主页', '微交互', 'AI 应用']
        }
      ]
    },

    /** 04 技能概览 */
    experience: {
      index: '03',
      title: 'Skills',
      subtitle: '常用技术栈',
      skillGroups: [
        {
          id: 'frontend',
          label: '前端与交互',
          items: ['Vue 3', 'Vite', 'SCSS', 'JavaScript', 'Element Plus']
        },
        {
          id: 'backend',
          label: '后端与数据',
          items: ['Java', 'Spring Boot', 'MyBatis', 'MySQL', 'Redis']
        },
        {
          id: 'infra',
          label: '工程与部署',
          items: ['Docker', 'Nginx', 'Linux', 'Git', 'RESTful API']
        }
      ]
    },

    /** 05 联系方式与社交入口 */
    contacts: {
      index: '04',
      title: 'Contact',
      subtitle: '找到我',
      note: '无论是技术交流、项目合作，还是单纯分享一首喜欢的歌，都欢迎联系。',
      items: [
        {
          id: 'email',
          label: 'Email',
          value: 'ahhhong1314@gmail.com',
          actionType: 'copy',
          hint: '点击复制邮箱'
        },
        {
          id: 'github',
          label: 'GitHub',
          value: 'github.com/ahhhong',
          href: 'https://github.com/ahhhong',
          actionType: 'link',
          hint: '前往主页'
        }
      ]
    }
  })
}
