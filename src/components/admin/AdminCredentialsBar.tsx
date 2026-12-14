import React from 'react';
import {
  ShieldCheck,
  Mail,
  Phone,
  MapPin
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const AdminCredentialsBar: React.FC = () => {
  const { currentUser } = useApp();

  const adminName = currentUser?.name || 'Parimal Shete';
  const adminEmail = currentUser?.email || 'parimalmshete@gmail.com';
  const adminPhone = currentUser?.phone || '+91 92849 83072';
  const adminDesignation = currentUser?.designation || 'Co-Founder & Community Architect';
  const adminRole = currentUser?.adminRole || 'Super Admin';
  const adminArea = currentUser?.area || 'Koregaon Park, Pune';

  return (
    <div className="w-full bg-[#F7F1E3] border-b border-[#1B1D2A]/10 px-4 py-2.5 text-xs">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-2.5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-[#182A5C] overflow-hidden shrink-0 flex items-center justify-center font-heading font-bold text-xs text-[#FDFCF4]">
            {currentUser?.avatar ? (
              <img
                src={currentUser.avatar}
                alt={adminName}
                className="w-full h-full object-cover"
              />
            ) : (
              adminName[0]
            )}
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-heading font-bold text-[#1B1D2A] text-xs truncate">
                {adminName}
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#182A5C]/10 text-[#182A5C] border border-[#182A5C]/20 flex items-center gap-1 shrink-0">
                <ShieldCheck className="w-3 h-3 text-[#182A5C]" />
                {adminRole}
              </span>
              <span className="text-[10px] font-semibold text-[#945D06] truncate hidden sm:inline">
                {adminDesignation}
              </span>
            </div>
            <div className="text-[10px] text-[#6B6E80] flex items-center gap-2 flex-wrap">
              <span className="flex items-center gap-1 text-[#4A4C5C]">
                <Mail className="w-3 h-3 text-[#E85D1A]" />
                <span className="truncate">{adminEmail}</span>
              </span>
              <span className="text-[#8C8F9E] hidden sm:inline">/</span>
              <span className="flex items-center gap-1 text-[#4A4C5C] hidden sm:flex">
                <Phone className="w-3 h-3 text-[#226F53]" />
                <span className="font-mono tabular-nums">{adminPhone}</span>
              </span>
              <span className="text-[#8C8F9E] hidden md:inline">/</span>
              <span className="flex items-center gap-1 text-[#4A4C5C] hidden md:flex">
                <MapPin className="w-3 h-3 text-[#945D06]" />
                <span>{adminArea}</span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
