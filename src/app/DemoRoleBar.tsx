import { RotateCcw, Users } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { Role } from '../domain/types';
import { useApp } from './AppContext';

export function DemoRoleSwitcher() {
  const { user, language, loginDemoRole, resetDemo } = useApp();
  const navigate = useNavigate();

  const handleSwitch = async (role: Role) => {
    await loginDemoRole(role);
    if (role === 'farmer') navigate('/farmer/dashboard');
    else if (role === 'buyer') navigate('/buyer/dashboard');
    else navigate('/hub/dashboard');
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5 text-xs">
      <span className="inline-flex items-center gap-1 font-semibold text-[#66736A]">
        <Users className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{language === 'hi' ? 'डेमो रोल:' : 'Demo:'}</span>
      </span>
      {(
        [
          { role: 'farmer', label: language === 'hi' ? 'किसान (Rajesh)' : 'Farmer (Rajesh)' },
          { role: 'buyer', label: language === 'hi' ? 'खरीदार (Green Valley)' : 'Buyer (Green Valley)' },
          { role: 'hub', label: language === 'hi' ? 'Hub (Phulwari)' : 'Hub (Phulwari)' },
        ] as const
      ).map((item) => {
        const active = user?.role === item.role;
        return (
          <button
            key={item.role}
            type="button"
            onClick={() => handleSwitch(item.role)}
            className={`px-2.5 py-1 rounded-full border font-semibold transition-colors cursor-pointer ${
              active
                ? 'bg-[#14532D] border-[#14532D] text-white'
                : 'bg-white border-[#DFE7DD] text-[#18221B] hover:border-[#14532D]'
            }`}
          >
            {item.label}
          </button>
        );
      })}
      <button
        type="button"
        onClick={() => {
          resetDemo();
          navigate('/login');
        }}
        title={language === 'hi' ? 'डेमो डेटा रीसेट करें' : 'Reset demo data'}
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-[#DFE7DD] bg-white text-[#66736A] hover:text-[#B91C1C] hover:border-[#B91C1C] font-semibold cursor-pointer"
      >
        <RotateCcw className="h-3 w-3" aria-hidden="true" />
        <span>{language === 'hi' ? 'रीसेट' : 'Reset'}</span>
      </button>
    </div>
  );
}
