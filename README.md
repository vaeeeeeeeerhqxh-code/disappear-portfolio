# disappear

Личный сайт Нурдаулета: немного обо мне, навыки, проекты и интерактивная лаборатория времени.

[Открыть портфолио](https://vaeeeeeeeerhqxh-code.github.io/disappear-portfolio/) · [Focus](https://vaeeeeeeeerhqxh-code.github.io/disappear-focus/) · [Исходники Focus](https://github.com/vaeeeeeeeerhqxh-code/disappear-focus)

Визуальная атмосфера — старые механизмы, тишина и холодный свет. Анимация включена при открытии; её можно остановить кнопкой в шапке.

## На сайте

- Обо мне и навыки: Java, C++, JavaScript, HTML, CSS, Dart и Flutter.
- «Механизм времени»: живой кристалл, бронзовые фрагменты, притяжение частиц, импульсы, пауза и перемотка по записанным состояниям.
- Проекты: приложение BLE Scale, концепция Aivia и отдельный таймер Focus.
- Контакты и ссылки на социальные сети.

## Запуск

Проект использует Next.js, React, TypeScript и Tailwind CSS. Версия pnpm указана в `package.json`.

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm dev
```

## Статическая сборка

```sh
pnpm build
```

Готовые файлы появятся в `out/`. Для размещения в подпапке задайте `BASE_PATH` при сборке.

## GitHub Pages

Сайт автоматически собирается и публикуется после коммита в `main`. Workflow `Deploy to GitHub Pages` можно также запустить вручную во вкладке Actions. В Settings → Pages выбран источник GitHub Actions; путь репозитория подставляется при сборке через `BASE_PATH`.

Focus живёт в отдельном репозитории и публикуется независимо. Карточка проекта ведёт на его GitHub Pages.
