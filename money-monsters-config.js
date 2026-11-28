// Rishi's settings for Money Monsters (money-monsters-rishi.html).
// money-monsters-rishi.html itself is shared, byte-identical, with River's Daily Doggo. Only this file differs.
// Do NOT rename the storage keys: Rishi's saved portfolio and progress live under them.
window.MONEY_MONSTERS_CONFIG = {
  name: 'Rishi',
  profile: 1, // which of the 3 saved portfolios is Rishi's (0, 1 or 2)
  dataKey: 'money-monsters-rishi-v1',
  ledgerKey: 'money-monsters-rishi-ledger-v1',
  hideParentZoneInFrame: true, // the Parent corner opens money-monsters-rishi.html#parent instead
  // Starting portfolios, only used before anything has been saved.
  defaults: [
    {age: 10, matchAt18: false, name: 'Reigen', value: 5000, deposits: 4200, recurring: 25, frequency: 'weekly', rate: 6, etfs: 'VFV:100'},
    {age: 12, matchAt18: false, name: 'Rishi Hayes', value: 0, deposits: 0, recurring: 0, frequency: 'weekly', rate: 6, etfs: ''},
    {age: 8, matchAt18: false, name: 'Kitty & Puppy', value: 1000, deposits: 850, recurring: 15, frequency: 'weekly', rate: 6, etfs: ''}
  ]
};
