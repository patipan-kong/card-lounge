import { number, signed, t } from '../i18n/i18n'

export const Coin = () => (
  <svg className="icon coin" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="10.500" fill="#ffc933" stroke="#a85c08" strokeWidth="2" /><circle cx="12" cy="12" r="7" fill="none" stroke="#fff0a8" strokeWidth="1.500" />
    <path d="M12 16.500c-3.400-2.700-4.700-4.300-4.700-6a2.400 2.400 0 0 1 4.700-.800 2.400 2.400 0 0 1 4.700.800c0 1.700-1.300 3.300-4.700 6Z" fill="#a85c08" />
  </svg>
)
export const Coins = ({ amount, plus }: { amount: number; plus?: boolean }) => (
  <span className="coins" role="img" aria-label={t(plus ? 'reward.coins' : 'profile.coins', { count: number(amount) })}><Coin />{plus ? signed(amount) : number(amount)}</span>
)
