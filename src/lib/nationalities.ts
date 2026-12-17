/** Common nationalities first, then the rest alphabetically. */
const COMMON = ["Nigeria", "Ghana", "United Kingdom", "United States", "South Africa", "Kenya", "United Arab Emirates", "Canada"];
const REST = [
  "Algeria", "Angola", "Argentina", "Australia", "Austria", "Belgium", "Benin", "Botswana", "Brazil", "Burkina Faso", "Cameroon", "Chad", "China", "Côte d’Ivoire",
  "Democratic Republic of the Congo", "Denmark", "Egypt", "Ethiopia", "Finland", "France", "Gabon", "Gambia", "Germany", "Guinea", "India", "Ireland", "Israel", "Italy",
  "Japan", "Lebanon", "Liberia", "Mali", "Mexico", "Morocco", "Netherlands", "New Zealand", "Niger", "Norway", "Pakistan", "Portugal", "Qatar", "Republic of the Congo",
  "Rwanda", "Saudi Arabia", "Senegal", "Sierra Leone", "Singapore", "South Korea", "Spain", "Sweden", "Switzerland", "Tanzania", "Togo", "Tunisia", "Turkey", "Uganda",
  "Zambia", "Zimbabwe", "Other",
];
export const NATIONALITIES = [...COMMON, ...REST];
