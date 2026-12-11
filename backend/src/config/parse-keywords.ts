import type { TransactionType } from '../types/domain.types';

/**
 * Words that signal a transaction type, in English and Roman Urdu. Checked in order; the first
 * match wins and EXPENSE is the default. Debt types only apply when a person is mentioned.
 */
export const TYPE_KEYWORDS: readonly { type: TransactionType; pattern: RegExp }[] = [
  {
    type: 'DEBT_COLLECTED',
    pattern:
      /\b(paid me back|returned (?:my|me)|gave (?:me )?back|got back|received back|wapas (?:mil|aa|aye|kiye|kar diye)|ne\b.*\bwapas|ne\b.*\blotay?e)/i,
  },
  {
    type: 'DEBT_REPAID',
    pattern: /\b(repaid|paid back|returned|lota(?:ya|ye|diye)|ko\b.*\bwapas|wapas (?:kar )?diye)/i,
  },
  {
    type: 'LEND',
    pattern: /\b(lent|lend|loan to|gave\b.*\bloan|udhaa?r (?:diy|de)|qarz[ae]? (?:diy|de)|ko\b.*\budhaa?r)/i,
  },
  {
    type: 'BORROW',
    pattern:
      /\b(borrow(?:ed)?|loan from|took\b.*\bloan|udhaa?r (?:liy|le)|qarz[ae]? (?:liy|le)|se\b.*\budhaa?r)/i,
  },
  { type: 'TRANSFER', pattern: /\b(transfer(?:red)?|moved?|shift(?:ed)?)\b/i },
  {
    type: 'INCOME',
    pattern:
      /\b(receiv(?:e|ed)|credited|deposit(?:ed)?|salary|tankhwah|earned|got paid|refund(?:ed)?|cashback|mil(?:a|e|ay|i)|aa(?:ya|ye|yi)|kamai|income|profit)\b/i,
  },
];

/**
 * Words that point to one of the default categories (by name). Earlier entries win, so more
 * specific ones come first. A user's own category names are matched before these.
 */
export const CATEGORY_KEYWORDS: readonly { category: string; pattern: RegExp }[] = [
  { category: 'Refunds', pattern: /\b(refund(?:ed)?|cashback|reversal)\b/i },
  { category: 'Salary', pattern: /\b(salary|tankhwah|pay ?check|payroll)\b/i },
  { category: 'Freelance', pattern: /\b(freelanc\w*|fiverr|upwork|client|project)\b/i },
  { category: 'Business', pattern: /\b(business|sales?|dukaa?n|munafa|profit)\b/i },
  { category: 'Gifts Received', pattern: /\b(eidi|gift|tohfa)\b/i },
  {
    category: 'Groceries',
    pattern:
      /\b(grocer(?:y|ies)|sabzi|doodh|milk|atta|anday|eggs?|fruits?|kiryana|imtiaz|naheed|chase ?up|carrefour|metro cash|krave ?mart)\b/i,
  },
  { category: 'Fuel', pattern: /\b(petrol|fuel|diesel|cng|pso|shell|total parco)\b/i },
  {
    category: 'Food & Dining',
    pattern:
      /\b(food|lunch|dinner|breakfast|nashta|khana|chai|tea|coffee|biryani|pizza|burger|shawarma|restaurant|dhaba|foodpanda|cheezious|kfc|mcdonald'?s?|domino'?s|optp|savour|kababjees|bakery|bakers)\b/i,
  },
  {
    category: 'Transport',
    pattern: /\b(careem|uber|indrive|yango|bykea|rickshaw|riksha|taxi|cab|bus|train|fare|parking|toll)\b/i,
  },
  { category: 'Rent', pattern: /\b(rent|house rent|makaan ka kiraya)\b/i },
  {
    category: 'Bills & Utilities',
    pattern: /\b(bills?|bijli|electricity|k-?electric|lesco|iesco|mepco|fesco|pesco|gas|ssgc|sngpl|water)\b/i,
  },
  {
    category: 'Mobile & Internet',
    pattern: /\b(mobile load|load|recharge|internet|wifi|ptcl|nayatel|storm ?fiber|zong|ufone|telenor)\b/i,
  },
  {
    category: 'Shopping',
    pattern:
      /\b(shopping|clothes|kapr?ay|kapre|shoes|joot[ae]y?|daraz|khaadi|outfitters|gul ahmed|priceoye)\b/i,
  },
  { category: 'Health', pattern: /\b(doctor|medicines?|dawai|pharmacy|hospital|clinic|lab test)\b/i },
  {
    category: 'Education',
    pattern: /\b(tuition|school|university|uni|college|books?|kitab\w*|course|fees?)\b/i,
  },
  {
    category: 'Entertainment',
    pattern: /\b(movie|cinema|netflix|spotify|youtube premium|games?|concert)\b/i,
  },
  { category: 'Family & Gifts', pattern: /\b(gift|tohfa|eidi|wedding|shaadi|birthday)\b/i },
  { category: 'Charity', pattern: /\b(charity|sadq[ae]|sadaqah|zakat|khairat|donat\w*)\b/i },
  { category: 'Travel', pattern: /\b(hotel|flight|air ?ticket|trip|travel|safar)\b/i },
];
