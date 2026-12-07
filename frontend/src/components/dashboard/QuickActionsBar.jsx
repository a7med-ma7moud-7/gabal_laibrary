import { BookPlus, Receipt, ShoppingBag, ShoppingCart } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { Button } from '../ui/index.js';

export function QuickActionsBar() {
  const { t } = useLanguage();
  const navigate = useNavigate();

  const actions = [
    {
      id: 'newSale',
      label: t('dashboard.quickActions.newSale'),
      icon: ShoppingCart,
      variant: 'primary',
      to: '/pos',
    },
    {
      id: 'addProduct',
      label: t('dashboard.quickActions.addProduct'),
      icon: BookPlus,
      variant: 'outline',
      to: '/products',
    },
    {
      id: 'addPurchase',
      label: t('dashboard.quickActions.addPurchase'),
      icon: ShoppingBag,
      variant: 'outline',
      to: '/purchases',
    },
    {
      id: 'addExpense',
      label: t('dashboard.quickActions.addExpense'),
      icon: Receipt,
      variant: 'outline',
      to: '/expenses',
    },
  ];

  return (
    <div className="flex flex-wrap items-center gap-2.5" aria-label={t('dashboard.quickActionsTitle')}>
      {actions.map((action) => (
        <Button
          key={action.id}
          variant={action.variant}
          size="md"
          leftIcon={action.icon}
          onClick={() => navigate(action.to)}
        >
          {action.label}
        </Button>
      ))}
    </div>
  );
}
