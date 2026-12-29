export const ICONS = {
  fire: '<svg class="ui-ico" viewBox="0 0 16 16" width="14" height="14" fill="currentColor"><path d="M8 1L10.5 5.2L9.2 6.8L12 9.2L10.4 14.5H5.6L4 9.2L6.8 6.8L5.5 5.2L8 1ZM8 8.2L6.8 11.8H9.2L8 8.2Z"/></svg>',
  walk: '<svg class="ui-ico" viewBox="0 0 16 16" width="14" height="14" fill="currentColor"><rect x="7" y="1.5" width="2.5" height="2.5"/><path d="M6 5H10L11.5 9H9.7L9 7.2L8.6 9.8L10.6 14.5H8.8L7.4 11.2L6 14.5H4.2L6.2 9.5L6.6 7L5 8.6L3.8 7.4L6 5Z"/></svg>',
  music: '<svg class="ui-ico" viewBox="0 0 16 16" width="14" height="14" fill="currentColor"><path d="M6 3V11.2A2.2 2.2 0 1 1 4.5 9.1V2H13V9.7A2.2 2.2 0 1 1 11.5 7.6V4.5H6V3Z"/></svg>',
  cam: '<svg class="ui-ico" viewBox="0 0 16 16" width="13" height="13" fill="currentColor"><path d="M2 4H10.5V12H2V4ZM11.5 6.2L14.5 4.2V11.8L11.5 9.8V6.2Z"/></svg>',
  rv: '<svg class="ui-ico" viewBox="0 0 16 16" width="13" height="13" fill="currentColor"><path d="M1.5 5H11.5L14.5 8V11.5H12.8A1.8 1.8 0 0 1 9.2 11.5H6.3A1.8 1.8 0 0 1 2.7 11.5H1.5V5ZM3.2 6.8V9H6.2V6.8H3.2ZM7.6 6.8V9H10.8V6.8H7.6Z"/></svg>',
  table: '<svg class="ui-ico" viewBox="0 0 16 16" width="13" height="13" fill="currentColor"><path d="M1.5 4.5L8 2L14.5 4.5V6H1.5V4.5ZM2.5 8.5H13.5V10H12V14H10.5V10H5.5V14H4V10H2.5V8.5Z"/></svg>',
  follow: '<svg class="ui-ico" viewBox="0 0 16 16" width="13" height="13" fill="currentColor"><path d="M2 2H6V3.5H3.5V6H2V2ZM10 2H14V6H12.5V3.5H10V2ZM2 10H3.5V12.5H6V14H2V10ZM12.5 10H14V14H10V12.5H12.5V10ZM6.5 6.5H9.5V9.5H6.5V6.5Z"/></svg>',
  panorama: '<svg class="ui-ico" viewBox="0 0 16 16" width="13" height="13" fill="currentColor"><path d="M1.5 3.5H14.5V12.5H1.5V3.5ZM3 5V11H13V5H3ZM5 9.5L7.2 7L9 8.8L10.4 7.4L12 9.5H5Z"/></svg>',
  tipi: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="square"><path d="M6.8 1.8 L13.5 14 H2.5 L9.2 1.8"/><path d="M6.2 14 L8 9.2 L9.8 14"/></svg>`,
  safari: `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="square"><path d="M2 7.5 L8 2.5 L14 7.5"/><path d="M3.2 7 V13.5 H12.8 V7"/><path d="M6.2 13.5 V9.5 H9.8 V13.5"/></svg>`,
  chat: '<svg class="ui-ico" viewBox="0 0 16 16" width="12" height="12" fill="currentColor"><path d="M2 2.5H14V11H6.2L3 13.8V11H2V2.5Z"/></svg>',
};

export function mountIcons(root = document) {
  root.querySelectorAll('[data-ico]').forEach((el) => {
    const key = el.getAttribute('data-ico');
    if (key && ICONS[key]) el.innerHTML = ICONS[key];
  });
}
