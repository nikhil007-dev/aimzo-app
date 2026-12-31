/** Daily quotes from the designed interface (same list, same rotation). */
export const QUOTES = [
  'Motivation starts you. Systems keep you.',
  "You don't need more time. You need fewer leaks.",
  "Every scroll is a vote for the life you say you don't want.",
  'Discipline is choosing what you want most over what you want now.',
  'One focused hour beats five distracted ones.',
  'Your future self is watching what you do right now.',
  'Boredom is where the work gets done.',
];
export const quoteOfDay = () => QUOTES[new Date().getDate() % QUOTES.length] ?? QUOTES[0];
