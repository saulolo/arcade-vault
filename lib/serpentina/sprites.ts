// Atlas de la fila pixel art de fruits.png (SPEC 08). Coordenadas de
// references/source-assets/snake-assets, con los nombres corregidos.
export type FruitSprite = {
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
};
export const FRUIT_SHEET = "/games/serpentina/fruits.png";
const ROW_Y = 136;
const ROW_H = 160;
const fruit = (name: string, x: number, w: number): FruitSprite => ({
  name,
  x,
  y: ROW_Y,
  w,
  h: ROW_H,
});
export const FRUITS: FruitSprite[] = [
  fruit("apple", 34, 110),
  fruit("banana", 186, 150),
  fruit("pineapple", 378, 110),
  fruit("grape", 540, 130),
  fruit("pumpkin", 712, 130),
  fruit("turnip", 894, 110),
  fruit("eggplant", 1066, 110),
  fruit("strawberry", 1228, 130),
  fruit("cherry", 1400, 130),
  fruit("carrot", 1582, 110),
  fruit("mushroom", 1734, 150),
  fruit("broccoli", 1906, 150),
  fruit("watermelon", 2068, 170),
  fruit("pepper", 2250, 140),
  fruit("kiwi", 2432, 130),
  fruit("lemon", 2604, 130),
  fruit("orange", 2786, 110),
  fruit("peach", 2948, 130),
  fruit("peanut", 3110, 150),
  fruit("raspberry", 3302, 110),
  fruit("tomato", 3454, 150),
  fruit("salad", 3637, 130),
];
