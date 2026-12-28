/** Ready-made shades for the admin colour picker, grouped the way people look for them. */
export const COLOUR_GROUPS: readonly { name: string; shades: readonly (readonly [name: string, hex: string])[] }[] = [
  { name: 'Reds', shades: [
    ['Red', '#D21F2B'], ['Bridal Red', '#B3101F'], ['Scarlet', '#E0301E'], ['Crimson', '#A6112B'], ['Cherry', '#8E1027'], ['Ruby', '#9B111E'],
    ['Tomato', '#E5533D'], ['Brick Red', '#9C3B2E'], ['Rust', '#A8492A'], ['Maroon', '#6B1420'], ['Burgundy', '#5E1224'], ['Wine', '#722F37'], ['Oxblood', '#4A1015'],
  ] },
  { name: 'Pinks', shades: [
    ['Pink', '#F28BB0'], ['Baby Pink', '#F9CFDD'], ['Blush Pink', '#F3D5CF'], ['Dusty Blush', '#DDB1A8'], ['Powder Pink', '#F4DADB'], ['Rose', '#E4637F'], ['Rose Pink', '#E88AA0'],
    ['Dusty Rose', '#C08081'], ['Old Rose', '#B76E79'], ['Bubblegum', '#FF8FC0'], ['Hot Pink', '#EE3D8B'], ['Fuchsia', '#D32C72'], ['Rani Pink', '#C9155F'], ['Magenta', '#B5177B'], ['Onion Pink', '#C98A8F'], ['Salmon', '#F2917E'],
  ] },
  { name: 'Peaches and oranges', shades: [
    ['Pastel Peach', '#F6CDB4'], ['Peach', '#F7B58F'], ['Apricot', '#F4A56A'], ['Coral', '#F2745F'], ['Melon', '#F69A79'], ['Orange', '#EE7A1B'], ['Tangerine', '#F28500'],
    ['Saffron', '#F29A1F'], ['Burnt Orange', '#C1551B'], ['Terracotta', '#B8604A'], ['Rose Clay', '#B5705B'], ['Amber', '#E69A1C'],
  ] },
  { name: 'Yellows', shades: [
    ['Yellow', '#F5D02F'], ['Lemon', '#F8E45C'], ['Butter', '#F8E8A6'], ['Pastel Yellow', '#FBF0B5'], ['Sunflower', '#F2B90C'], ['Haldi Yellow', '#E8A800'], ['Marigold', '#EBA120'], ['Mustard', '#CC9A21'], ['Ochre', '#B9822B'],
  ] },
  { name: 'Greens', shades: [
    ['Green', '#2E8B4A'], ['Mint', '#BFE5CF'], ['Pista Green', '#C6DBA0'], ['Sage', '#A9B797'], ['Parrot Green', '#5DB13A'], ['Lime', '#A9CF3A'], ['Mehendi Green', '#7A7A28'], ['Olive', '#6B6B32'],
    ['Moss', '#5D6B3A'], ['Emerald', '#0E7A53'], ['Jade', '#1E9A74'], ['Bottle Green', '#0F4A35'], ['Forest Green', '#23513A'], ['Hunter Green', '#2C4A38'],
  ] },
  { name: 'Teals and turquoise', shades: [
    ['Aqua', '#A9E0E0'], ['Sea Green', '#4FB3A0'], ['Turquoise', '#30B7B4'], ['Firozi', '#17A3B0'], ['Teal', '#0F7377'], ['Peacock', '#0B5F6E'], ['Deep Teal', '#0A4A50'],
  ] },
  { name: 'Blues', shades: [
    ['Blue', '#2C62C4'], ['Baby Blue', '#C4DDF2'], ['Powder Blue', '#B3CBDD'], ['Sky Blue', '#87BEE6'], ['Ice Blue', '#DCEBF3'], ['Cornflower', '#6A90DA'], ['Denim', '#456A93'], ['Dusty Blue', '#7C95AB'],
    ['Cobalt', '#1746A2'], ['Royal Blue', '#2342B8'], ['Sapphire', '#143C8C'], ['Navy', '#1B2748'], ['Midnight Blue', '#121A33'],
  ] },
  { name: 'Purples', shades: [
    ['Purple', '#6E3A96'], ['Lavender', '#D5C8EA'], ['Lilac', '#C9A9D6'], ['Mauve', '#A97F98'], ['Orchid', '#BE68B8'], ['Violet', '#7A4BC0'], ['Amethyst', '#8D5DB0'], ['Jamun', '#4B1E45'], ['Plum', '#65264F'], ['Aubergine', '#3A1B33'],
  ] },
  { name: 'Browns and tans', shades: [
    ['Brown', '#6F4530'], ['Nude', '#E5C3AB'], ['Beige', '#E2D0B6'], ['Sand', '#D3BC9A'], ['Camel', '#BE8E57'], ['Tan', '#B27F50'], ['Cognac', '#97532A'], ['Caramel', '#AF6E33'],
    ['Taupe', '#9A887A'], ['Mocha', '#7E5E4C'], ['Coffee', '#54382A'], ['Chocolate', '#432619'], ['Espresso Noir', '#2E1D17'],
  ] },
  { name: 'Whites, greys and black', shades: [
    ['White', '#FFFFFF'], ['Off White', '#F8F5EE'], ['Pearl', '#F0EAE0'], ['Ivory', '#FBF6E4'], ['Cream', '#F6ECD3'], ['Champagne Cream', '#EBDCC0'], ['Light Grey', '#D6D6D6'], ['Grey', '#969696'],
    ['Slate', '#626A73'], ['Charcoal', '#3A3A3D'], ['Black', '#111111'],
  ] },
  { name: 'Metallics', shades: [
    ['Gold', '#CFA63D'], ['Light Gold', '#E3CB84'], ['Antique Gold', '#A6812F'], ['Champagne Gold', '#DCC49A'], ['Rose Gold', '#C98F7F'], ['Copper', '#B16A3C'], ['Bronze', '#8A6236'], ['Brass', '#B5983F'],
    ['Silver', '#C3C6CA'], ['Antique Silver', '#8E9094'], ['Gunmetal', '#4A4F55'],
  ] },
];

const byName = new Map(COLOUR_GROUPS.flatMap((g) => g.shades.map(([n, hex]) => [n.toLowerCase(), hex] as const)));
/** The shade for a colour name we know, such as "Emerald". */
export const shadeFor = (name: string) => byName.get(name.trim().toLowerCase());

const parts = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (hex: string, target: number, amount: number) =>
  `#${parts(hex).map((c) => Math.round(c + (target - c) * amount).toString(16).padStart(2, '0')).join('')}`.toUpperCase();

/** The same colour from light to dark, with the colour itself in the middle. */
export const shadesOf = (hex: string) => [
  ...[0.78, 0.58, 0.38, 0.19].map((a) => mix(hex, 255, a)),
  hex.toUpperCase(),
  ...[0.16, 0.32, 0.48, 0.64].map((a) => mix(hex, 0, a)),
];

/** True when dark text reads better on this colour. */
export const isLight = (hex: string) => {
  const [r, g, b] = parts(hex) as [number, number, number];
  return r * 0.299 + g * 0.587 + b * 0.114 > 160;
};
