export const SECTIONS = [
  { id: 'top', numeral: 'I', label: 'Начало' },
  { id: 'about', numeral: 'II', label: 'Обо мне' },
  { id: 'skills', numeral: 'III', label: 'Навыки' },
  { id: 'lab', numeral: 'IV', label: 'Лаборатория' },
  { id: 'projects', numeral: 'V', label: 'Проекты' },
  { id: 'contact', numeral: 'VI', label: 'Связь' },
] as const

export const SKILL_GROUPS = [
  {
    title: 'Языки общего назначения',
    items: ['Java', 'C++'],
  },
  {
    title: 'Веб',
    items: ['JavaScript', 'HTML', 'CSS'],
  },
  {
    title: 'Мобильные приложения',
    items: ['Dart', 'Flutter'],
    project: { name: 'BLE Scale', href: '#project-ble-scale' },
  },
] as const

export const PROJECTS = [
  {
    id: 'project-ble-scale',
    name: 'BLE Scale',
    status: 'Приложение',
    isConcept: false,
    task: 'Принимать данные с Bluetooth-весов и не терять их между взвешиваниями.',
    done: 'Flutter-приложение с подключением к весам, измерениями, пользовательскими профилями и историей.',
    stack: ['Flutter', 'Dart', 'Bluetooth LE'],
    href: 'https://github.com/vaeeeeeeeerhqxh-code/blescalelocal',
  },
  {
    id: 'project-aivia',
    name: 'Aivia',
    status: 'Концепция',
    isConcept: true,
    task: 'Собрать здоровье и питание в одном умном трекере.',
    done: 'Описана концепция: приложение, весы, часы и AI-помощник. Это замысел, а не готовые функции.',
    stack: ['В проработке'],
    href: 'https://github.com/vaeeeeeeeerhqxh-code/Aivia',
  },
] as const

export const CONTACTS = [
  { label: 'GitHub', handle: 'vaeeeeeeeerhqxh-code', href: 'https://github.com/vaeeeeeeeerhqxh-code' },
  { label: 'Instagram', handle: '@koishymanoov', href: 'https://www.instagram.com/koishymanoov/' },
  { label: 'TikTok', handle: '@koishymanoov', href: 'https://www.tiktok.com/@koishymanoov' },
] as const

export const PHONE = { display: '+7 775 076 75 21', href: 'tel:+77750767521' }
