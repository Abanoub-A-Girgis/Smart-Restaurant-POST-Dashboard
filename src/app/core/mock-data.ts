import { Order, Product } from './models';

const item = (name: string, quantity: number, price: number) => ({ name, quantity, price });
const aiIdle = () => ({ status: 'idle' as const, content: '', attempts: 0 });

export const INITIAL_ORDERS: Order[] = [
  { id: '1048', customer: 'Omar Hassan', channel: 'Delivery', status: 'Preparing', priority: 'urgent', createdAt: new Date(Date.now() - 22 * 60000), promisedMinutes: 30, items: [item('Smash Burger', 2, 18), item('Truffle Fries', 1, 8)], total: 44, ai: { status: 'success', content: 'Kitchen is near capacity. Expedite grill items to protect the delivery window.', kind: 'kitchen', attempts: 1 }, version: 1 },
  { id: '1049', customer: 'Maya Ali', channel: 'Walk-in', status: 'Received', priority: 'high', createdAt: new Date(Date.now() - 9 * 60000), promisedMinutes: 20, items: [item('Chicken Bowl', 1, 16), item('Sparkling Water', 1, 4)], total: 20, ai: { status: 'success', content: 'Allergy note mentions sesame. Confirm tahini removal before preparation.', kind: 'allergy', attempts: 1 }, version: 1 },
  { id: '1050', customer: 'Noor Ahmed', channel: 'Online', status: 'Ready', priority: 'normal', createdAt: new Date(Date.now() - 16 * 60000), promisedMinutes: 25, items: [item('Margherita Pizza', 1, 15), item('Cola', 2, 3)], total: 21, ai: aiIdle(), version: 1 },
  { id: '1051', customer: 'Youssef Adel', channel: 'Delivery', status: 'Preparing', priority: 'high', createdAt: new Date(Date.now() - 14 * 60000), promisedMinutes: 28, items: [item('Crispy Chicken', 2, 17), item('Loaded Fries', 1, 9)], total: 43, ai: { status: 'streaming', content: 'Courier arrival is trending early. Prioritize', kind: 'risk', attempts: 1 }, version: 1 },
  { id: '1052', customer: 'Sara Nabil', channel: 'Walk-in', status: 'Delivered', priority: 'normal', createdAt: new Date(Date.now() - 31 * 60000), promisedMinutes: 25, items: [item('Halloumi Wrap', 1, 13), item('Iced Tea', 1, 4)], total: 17, ai: aiIdle(), version: 1 },
  { id: '1053', customer: 'Karim Samir', channel: 'Online', status: 'Received', priority: 'normal', createdAt: new Date(Date.now() - 4 * 60000), promisedMinutes: 25, items: [item('Classic Burger', 1, 14)], total: 14, ai: { status: 'loading', content: '', attempts: 1 }, version: 1 },
];

const productNames: Record<Product['category'], string[]> = {
  Meals: ['Smash Burger', 'Classic Burger', 'Chicken Bowl', 'Crispy Chicken', 'Margherita Pizza', 'Halloumi Wrap', 'Steak Sandwich', 'Falafel Bowl'],
  Sides: ['Truffle Fries', 'Loaded Fries', 'Onion Rings', 'Green Salad', 'Garlic Bread', 'Coleslaw'],
  Drinks: ['Sparkling Water', 'Cola', 'Iced Tea', 'Lemon Mint', 'Orange Juice', 'Cold Brew'],
  Desserts: ['Lotus Cheesecake', 'Chocolate Brownie', 'Mango Pudding', 'Ice Cream Sundae'],
};

export const PRODUCTS: Product[] = Object.entries(productNames).flatMap(([category, names], categoryIndex) =>
  names.flatMap((name, nameIndex) => Array.from({ length: 18 }, (_, variation) => ({
    id: categoryIndex * 1000 + nameIndex * 20 + variation,
    name: variation ? `${name} ${['Combo', 'Large', 'Spicy'][variation % 3]}` : name,
    category: category as Product['category'],
    price: 3 + categoryIndex * 2 + nameIndex * 1.35 + variation * .25,
    available: variation % 13 !== 0,
  })))
);

