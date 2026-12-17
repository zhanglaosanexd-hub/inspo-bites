window.INSPO_MOTION = {
  section: {
    id: "motion", label: "Motion", title: "交互动效", eyebrow: "Motion",
    description: "在线体验微交互，复制代码或 Codex 提示词。",
    showFilters: true, filters: ["All", "输入框", "复选框"],
  },
  items: [
    {
      id: "motion-password-strength", section: "motion", title: "密码强度",
      description: "输入时实时显示强度，点击眼睛图标切换密码可见性。",
      tags: ["输入框", "密码强度"], component: "password-strength",
      createdAt: "2026-12-17T03:35:00.000Z", dateAdded: "2026-12-17",
    },
    {
      id: "motion-checkbox-list", section: "motion", title: "勾选清单",
      description: "勾选任务，查看勾号回弹、文字划线和完成进度的变化。",
      tags: ["复选框", "勾选清单"], component: "checkbox-list",
      createdAt: "2026-12-17T03:35:00.000Z", dateAdded: "2026-12-17",
    },
  ],
};
