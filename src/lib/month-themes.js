// What to show for each month of the "12 Months, 12 Drops" section: the festivals of that month in India
// and the weather (light cottons for the heat, quick-dry cotton in the monsoon, richer fabrics in winter).
//
// `words` are matched against each product's category, name, colour, fabric and description.
// A positive number pulls a product towards that month, a negative number keeps it away.
// Edit freely — e.g. add  "yellow": 3  to January to favour yellow pieces.
export const MONTH_THEMES = {
  1: { label: "Sankranti · Winter warmth", words: { bandhani: 3, bandhej: 3, saffron: 3, mustard: 3, rust: 2, "modal silk": 2, kurti: 2, "cotton slub": 1, silk: 1, linen: -2, mul: -2, "off-white": -1 } },
  2: { label: "Basant Panchami · Spring begins", words: { mustard: 3, yellow: 3, saffron: 2, "dusty rose": 3, rose: 2, gota: 3, anarkali: 3, chikankari: 2, chanderi: 2, georgette: 1, linen: -1 } },
  3: { label: "Holi · Spring brights", words: { "off-white": 2, ivory: 1, "block-print": 3, block: 1, cambric: 2, terracotta: 2, bandhani: 2, cotton: 1, kurti: 1 } },
  4: { label: "Baisakhi & Ugadi · Summer heat", words: { chikankari: 4, ivory: 3, mul: 3, linen: 2, cambric: 2, georgette: 1, "off-white": 2, silk: -2, brocade: -3, sequin: -3, lehenga: -3, corset: -2 } },
  5: { label: "Peak summer · Light & breathable", words: { linen: 4, mul: 3, sand: 3, beige: 2, midi: 2, wrap: 2, dress: 2, "off-white": 2, cotton: 1, kaftan: 1, silk: -3, brocade: -3, sequin: -3, lehenga: -3, corset: -2 } },
  6: { label: "Monsoon arrives · Quick-dry cotton", words: { handloom: 3, clay: 2, ajrakh: 3, mitti: 2, cotton: 2, kaftan: 3, maxi: 2, dress: 1, olive: 1, silk: -2, brocade: -3, sequin: -3, georgette: -2, lehenga: -3 } },
  7: { label: "Hariyali Teej · Monsoon green", words: { olive: 4, green: 4, chanderi: 3, "co-ord": 3, kurta: 2, cotton: 1, mustard: 1, brocade: -3, sequin: -3, lehenga: -2 } },
  8: { label: "Raksha Bandhan · Festive & light", words: { chanderi: 3, gota: 2, anarkali: 3, "dusty rose": 2, kesar: 2, saffron: 2, mirror: 1, festive: 2, "a-line": 2, kurti: 1, sequin: -2, brocade: -2 } },
  9: { label: "Ganesh Chaturthi · Paithani & pastels", words: { paithani: 5, "cotton silk": 3, saffron: 3, kesar: 3, mustard: 2, "co-ord": 2, "a-line": 2, kurti: 1, sequin: -2 } },
  10: { label: "Navratri · Garba nights", words: { lehenga: 5, mirror: 4, ajrakh: 3, bandhani: 3, maroon: 2, red: 2, festive: 2, rust: 1 } },
  11: { label: "Diwali & wedding season", words: { brocade: 4, zari: 4, gold: 3, anarkali: 2, corset: 2, maroon: 2, festive: 2, silk: 1, sequin: 1, black: 1 } },
  12: { label: "Winter parties · New Year", words: { sequin: 5, midnight: 3, black: 2, corset: 3, brocade: 2, zari: 2, velvet: 3, georgette: 1, linen: -3, mul: -3, cambric: -2 } },
};

export function themeScore(product, month) {
  const theme = MONTH_THEMES[month];
  if (!theme) return 0;
  const hay = ` ${product.category} ${product.name} ${product.color} ${product.fabric} ${product.description || ""} `.toLowerCase();
  return Object.entries(theme.words).reduce((sum, [word, weight]) => (hay.includes(word) ? sum + weight : sum), 0);
}
