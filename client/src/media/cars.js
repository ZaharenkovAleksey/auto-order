const images = import.meta.glob("./*.jpg", {
  eager: true,
  query: "?url",
  import: "default"
});

export const carImages = Object.fromEntries(
  Array.from({ length: 16 }, (_, index) => {
    const number = index + 1;
    const path = `./${number}.jpg`;

    if (!images[path]) {
      throw new Error(`Добавьте файл src/media/${number}.jpg`);
    }

    return [number, images[path]];
  })
);