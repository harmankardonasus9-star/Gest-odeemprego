import React, { useState, useEffect, useRef } from 'react';
import { 
  BrowserRouter as Router, 
  Routes, 
  Route, 
  Link, 
  useNavigate,
  Navigate,
  useParams,
  useLocation
} from 'react-router-dom';
import { 
  onAuthStateChanged, 
  signInWithPopup, 
  GoogleAuthProvider, 
  signOut,
  User
} from 'firebase/auth';
import { 
  doc, 
  getDoc, 
  setDoc, 
  Timestamp,
  collection,
  onSnapshot,
  query,
  orderBy,
  where,
  addDoc,
  updateDoc,
  deleteDoc
} from 'firebase/firestore';
import { auth, db, storage } from './firebase';
import { useMediaUpload } from './hooks/useMediaUpload';
import { UserProfile, EventAd, OperationType, FirestoreErrorInfo } from './types';
import { LogIn, LogOut, Plus, LayoutDashboard, Home, Calendar, MapPin, Phone, DollarSign, Image as ImageIcon, Video, Trash2, Edit, Search, X, ChevronRight, Info, Upload, CheckCircle2, AlertCircle, Briefcase, Building2, Clock, GraduationCap, Coins, MoreVertical, Share2, Facebook, Instagram, Copy, ExternalLink } from 'lucide-react';
import { cn } from './lib/utils';
import { JobVacancy } from './types';

// --- Constants ---
const CURRENCY_CODE = 'AOA';
const CURRENCY_SYMBOL = 'Kz';
const PHONE_PLACEHOLDER = '+244 9XX XXX XXX';

// --- Error Handling ---
function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// --- Components ---

const ShareMenu: React.FC<{ 
  title: string, 
  url: string, 
  className?: string
}> = ({ title, url, className }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (copied) {
      const timer = setTimeout(() => setCopied(false), 2000);
      return () => clearTimeout(timer);
    }
  }, [copied]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const shareLinks = [
    {
      name: 'WhatsApp',
      icon: <Share2 className="w-4 h-4" />,
      color: 'text-green-600',
      bg: 'bg-green-50',
      action: () => window.open(`https://wa.me/?text=${encodeURIComponent(title + ': ' + url)}`, '_blank')
    },
    {
      name: 'Facebook',
      icon: <Facebook className="w-4 h-4" />,
      color: 'text-blue-600',
      bg: 'bg-blue-50',
      action: () => window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`, '_blank')
    },
    {
      name: 'Instagram',
      icon: <Instagram className="w-4 h-4" />,
      color: 'text-pink-600',
      bg: 'bg-pink-50',
      action: () => {
        navigator.clipboard.writeText(url);
        setCopied(true);
      }
    },
    {
      name: 'Copiar Link',
      icon: <Copy className="w-4 h-4" />,
      color: 'text-gray-600',
      bg: 'bg-gray-50',
      action: () => {
        navigator.clipboard.writeText(url);
        setCopied(true);
      }
    }
  ];

  return (
    <div className={cn("relative inline-block", className)} ref={menuRef}>
      <button 
        onClick={(e) => {
          e.stopPropagation();
          setIsOpen(!isOpen);
        }}
        className="p-2 rounded-xl bg-white/90 backdrop-blur-sm shadow-sm hover:bg-brand-primary hover:text-white transition-all border border-gray-100 flex items-center justify-center relative"
        title="Partilhar"
      >
        <MoreVertical className="w-4 h-4" />
        {copied && (
          <div className="absolute -top-10 left-1/2 -translate-x-1/2 bg-gray-900 text-white text-[10px] font-black px-2 py-1 rounded shadow-xl animate-in fade-in zoom-in duration-200 whitespace-nowrap">
            COPIADO!
          </div>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-48 bg-white rounded-2xl shadow-2xl border border-gray-100 py-2 z-[70] animate-in fade-in zoom-in duration-200 origin-top-right">
          <div className="px-4 py-2 border-b border-gray-50 mb-1">
            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Partilhar</p>
          </div>
          {shareLinks.map((link) => (
            <button
              key={link.name}
              onClick={(e) => {
                e.stopPropagation();
                link.action();
                setIsOpen(false);
              }}
              className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-gray-50 transition-colors text-left"
            >
              <div className={cn("p-1.5 rounded-lg", link.bg, link.color)}>
                {link.icon}
              </div>
              <span className="text-sm font-bold text-gray-700">{link.name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

const Toast = ({ message, type, onClose }: { message: string, type: 'success' | 'info', onClose: () => void }) => {
  useEffect(() => {
    const timer = setTimeout(onClose, 5000);
    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-[100] animate-in slide-in-from-bottom duration-500">
      <div className={cn(
        "px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-4 border backdrop-blur-md",
        type === 'success' ? "bg-green-500/90 border-green-400 text-white" : "bg-brand-primary/90 border-brand-primary/50 text-white"
      )}>
        {type === 'success' ? <CheckCircle2 className="w-6 h-6" /> : <Info className="w-6 h-6" />}
        <p className="font-black text-sm uppercase tracking-widest">{message}</p>
        <button onClick={onClose} className="ml-4 opacity-50 hover:opacity-100 transition-opacity">
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

const Navbar = ({ userProfile, onLogin, onLogout }: { 
  userProfile: UserProfile | null, 
  onLogin: () => void, 
  onLogout: () => void 
}) => {
  return (
    <nav className="sticky top-0 z-50 bg-white border-b border-gray-100 px-4 py-4">
      <div className="max-w-7xl mx-auto flex justify-between items-center">
        <Link to="/" className="flex items-center gap-2 text-2xl font-display font-bold text-brand-primary tracking-tight">
          <div className="bg-brand-primary p-1.5 rounded-lg">
            <Calendar className="w-6 h-6 text-white" />
          </div>
          <span>EventHub</span>
        </Link>
        
        <div className="flex items-center gap-6">
          <Link to="/" className="hidden md:flex items-center gap-1.5 text-gray-600 hover:text-brand-primary font-medium transition-colors">
            <Home className="w-4.5 h-4.5" />
            <span>Início</span>
          </Link>
          
          {userProfile ? (
            <>
              <Link to="/dashboard" className="flex items-center gap-1.5 text-gray-600 hover:text-brand-primary font-medium transition-colors">
                <LayoutDashboard className="w-4.5 h-4.5" />
                <span>Painel</span>
              </Link>
              <div className="flex items-center gap-3 pl-6 border-l border-gray-100">
                <div className="hidden sm:block text-right">
                  <div className="text-sm font-bold text-gray-900 leading-none mb-0.5">{userProfile.displayName}</div>
                  <div className="text-[10px] text-gray-400 uppercase tracking-wider font-bold">Anunciante</div>
                </div>
                <img 
                  src={userProfile.photoURL || `https://ui-avatars.com/api/?name=${userProfile.displayName}`} 
                  alt={userProfile.displayName}
                  className="w-10 h-10 rounded-xl border-2 border-gray-50 shadow-sm"
                />
                <button 
                  onClick={onLogout}
                  className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all"
                  title="Sair"
                >
                  <LogOut className="w-5 h-5" />
                </button>
              </div>
            </>
          ) : (
            <button 
              onClick={onLogin}
              className="flex items-center gap-2 bg-brand-primary text-white px-6 py-2.5 rounded-xl hover:bg-brand-secondary transition-all shadow-lg shadow-brand-primary/20 active:scale-95 font-bold"
            >
              <LogIn className="w-4.5 h-4.5" />
              <span>Entrar</span>
            </button>
          )}
        </div>
      </div>
    </nav>
  );
};

const EventCard: React.FC<{ 
  event: EventAd, 
  isOwner?: boolean,
  onDelete?: (id: string) => void,
  onEdit?: (event: EventAd) => void,
  onClick?: (event: EventAd) => void
}> = ({ event, isOwner, onDelete, onEdit, onClick }) => {
  const isNew = event.createdAt && (Date.now() - event.createdAt.toMillis() < 24 * 60 * 60 * 1000);

  return (
    <div 
      onClick={() => onClick?.(event)}
      className={cn(
        "group bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-sm hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 flex flex-col h-full",
        onClick && "cursor-pointer"
      )}
    >
      <div className="p-6 flex-1 flex flex-col">
        <div className="flex justify-between items-start mb-4">
          <div className="flex items-center gap-2">
            <span className="bg-brand-secondary/10 text-brand-secondary text-[10px] font-black px-2 py-0.5 rounded uppercase tracking-widest">
              Evento
            </span>
            <span className="text-[10px] text-gray-400 font-medium">
              {event.createdAt.toDate().toLocaleDateString('pt-AO')}
            </span>
          </div>
          <ShareMenu 
            title={event.title} 
            url={`${window.location.origin}/event/${event.id}`} 
          />
        </div>
        
        <div className="flex justify-between items-start mb-4">
          <h3 className="text-xl font-display font-bold text-gray-900 line-clamp-2 group-hover:text-brand-primary transition-colors">
            {event.title}
          </h3>
          <div className="flex flex-col items-end gap-2 shrink-0 ml-4">
            <div className="bg-brand-primary text-white px-3 py-1 rounded-lg font-bold text-xs shadow-lg">
              {event.price || 'GRÁTIS'}
            </div>
            {isNew && (
              <div className="bg-brand-accent text-white px-3 py-1 rounded-lg font-black text-[10px] uppercase tracking-widest shadow-lg animate-pulse">
                NOVO
              </div>
            )}
          </div>
        </div>
        
        <div className="space-y-2.5 mt-auto">
          <div className="flex items-center gap-2.5 text-gray-500 text-sm">
            <div className="bg-gray-100 p-1.5 rounded-lg">
              <MapPin className="w-3.5 h-3.5 text-brand-primary" />
            </div>
            <span className="line-clamp-1 font-medium">{event.location}</span>
          </div>
          <div className="flex items-center gap-2.5 text-gray-500 text-sm">
            <div className="bg-gray-100 p-1.5 rounded-lg">
              <Phone className="w-3.5 h-3.5 text-brand-primary" />
            </div>
            <span className="font-medium">{event.contact}</span>
          </div>
        </div>

        {isOwner && (
          <div className="flex gap-2 mt-6 pt-4 border-t border-gray-50" onClick={e => e.stopPropagation()}>
            <button 
              onClick={() => onEdit?.(event)}
              className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-gray-50 text-gray-600 hover:bg-brand-primary hover:text-white transition-all text-xs font-bold"
            >
              <Edit className="w-3.5 h-3.5" />
              Editar
            </button>
            <button 
              onClick={() => onDelete?.(event.id)}
              className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-red-50 text-red-600 hover:bg-red-600 hover:text-white transition-all text-xs font-bold"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Excluir
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

const JobCard: React.FC<{ 
  job: JobVacancy, 
  isOwner?: boolean,
  onDelete?: (id: string) => void,
  onEdit?: (job: JobVacancy) => void,
  onClick?: (job: JobVacancy) => void
}> = ({ job, isOwner, onDelete, onEdit, onClick }) => {
  const isNew = job.createdAt && (Date.now() - job.createdAt.toMillis() < 24 * 60 * 60 * 1000);
  const typeLabels = {
    'full-time': 'Tempo Inteiro',
    'part-time': 'Meio Período',
    'contract': 'Contrato',
    'internship': 'Estágio'
  };

  return (
    <div 
      onClick={() => onClick?.(job)}
      className={cn(
        "group bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-sm hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 flex flex-col h-full",
        onClick && "cursor-pointer"
      )}
    >
      <div className="p-6 flex-1 flex flex-col relative">
        <div className="absolute top-4 right-4 z-10 flex gap-2">
          <ShareMenu 
            title={job.title} 
            url={`${window.location.origin}/job/${job.id}`} 
          />
          {isNew && (
            <div className="bg-brand-accent text-white px-2 py-0.5 rounded-lg font-black text-[8px] uppercase tracking-widest shadow-lg animate-pulse h-fit mt-1">
              NOVO
            </div>
          )}
        </div>
        <div className="flex items-start justify-between mb-4">
          <div className="w-14 h-14 bg-brand-primary/5 rounded-2xl flex items-center justify-center border border-brand-primary/10 group-hover:border-brand-primary/30 transition-colors">
            <Building2 className="w-7 h-7 text-brand-primary/40" />
          </div>
          <span className="bg-brand-primary/10 text-brand-primary text-[10px] font-black px-2.5 py-1 rounded-lg uppercase tracking-widest">
            {typeLabels[job.type]}
          </span>
        </div>

        <h3 className="text-lg font-display font-bold text-gray-900 mb-1 line-clamp-1 group-hover:text-brand-primary transition-colors">
          {job.title}
        </h3>
        <p className="text-brand-secondary font-bold text-sm mb-4">{job.company}</p>
        
        <div className="space-y-3 mt-auto">
          <div className="flex items-center gap-2.5 text-gray-500 text-xs font-medium">
            <MapPin className="w-3.5 h-3.5 text-gray-400" />
            <span>{job.location}</span>
          </div>
          <div className="flex items-center gap-2.5 text-gray-500 text-xs font-medium">
            <Briefcase className="w-3.5 h-3.5 text-gray-400" />
            <span>{job.category}</span>
          </div>
          {job.salary && (
            <div className="flex items-center gap-2.5 text-brand-accent text-xs font-black">
              <Coins className="w-3.5 h-3.5" />
              <span>{job.salary}</span>
            </div>
          )}
        </div>

        <div className="mt-6 pt-4 border-t border-gray-50 flex items-center justify-between">
          <span className="text-[10px] text-gray-400 font-medium">
            Postado em {job.createdAt.toDate().toLocaleDateString('pt-AO')}
          </span>
          {!isOwner && (
            <span className="text-brand-primary text-[10px] font-black uppercase tracking-widest flex items-center gap-1">
              Candidatar-se <ChevronRight className="w-3 h-3" />
            </span>
          )}
        </div>

        {isOwner && (
          <div className="flex gap-2 mt-4" onClick={e => e.stopPropagation()}>
            <button 
              onClick={() => onEdit?.(job)}
              className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-gray-50 text-gray-600 hover:bg-brand-primary hover:text-white transition-all text-xs font-bold"
            >
              <Edit className="w-3.5 h-3.5" />
              Editar
            </button>
            <button 
              onClick={() => onDelete?.(job.id)}
              className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-red-50 text-red-600 hover:bg-red-600 hover:text-white transition-all text-xs font-bold"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Excluir
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

const MediaGrid = ({ media, onSelect }: { media: string[], onSelect: (index: number) => void }) => {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 p-4 bg-gray-50 rounded-3xl border border-gray-100">
      {media.map((m, idx) => (
        <div 
          key={idx} 
          onClick={() => onSelect(idx)}
          className="relative aspect-square rounded-2xl overflow-hidden cursor-pointer group hover:ring-4 hover:ring-brand-primary/20 transition-all shadow-sm"
        >
          {m.includes('.mp4') || m.includes('.mov') ? (
            <div className="w-full h-full bg-gray-800 flex items-center justify-center">
              <Video className="w-8 h-8 text-white/50 group-hover:scale-110 transition-transform" />
            </div>
          ) : (
            <img src={m} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" referrerPolicy="no-referrer" />
          )}
          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors" />
        </div>
      ))}
    </div>
  );
};

const JobDetailModal = ({ job, onClose }: { job: JobVacancy, onClose: () => void }) => {
  const [selectedMediaIndex, setSelectedMediaIndex] = useState<number | null>(null);
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl w-full max-w-4xl max-h-[90vh] overflow-y-auto shadow-2xl animate-in zoom-in duration-300">
        <div className="p-8 lg:p-12">
          <div className="flex justify-between items-start mb-8">
            <div className="flex items-center gap-6">
              <div className="w-20 h-20 bg-brand-primary/5 rounded-2xl flex items-center justify-center border border-brand-primary/10">
                <Building2 className="w-10 h-10 text-brand-primary/40" />
              </div>
              <div>
                <h2 className="text-2xl md:text-3xl font-display font-black text-gray-900 mb-1">{job.title}</h2>
                <p className="text-brand-primary font-bold text-lg">{job.company}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <ShareMenu 
                title={job.title} 
                url={`${window.location.origin}/job/${job.id}`} 
              />
              <button onClick={onClose} className="text-gray-400 hover:text-gray-600 p-2 rounded-xl hover:bg-gray-100 transition-all">
                <X className="w-6 h-6" />
              </button>
            </div>
          </div>

          <div className="animate-in fade-in duration-500">
            {job.media && job.media.length > 0 && (
              <div className="mb-12">
                <MediaGrid media={job.media} onSelect={setSelectedMediaIndex} />
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-12">
              <div className="bg-gray-50 p-6 rounded-2xl border border-gray-100">
                <div className="text-[10px] text-gray-400 font-black uppercase tracking-widest mb-2 flex items-center gap-1">
                  <MapPin className="w-3 h-3" /> Localização
                </div>
                <div className="text-gray-900 font-bold">{job.location}</div>
              </div>
              <div className="bg-gray-50 p-6 rounded-2xl border border-gray-100">
                <div className="text-[10px] text-gray-400 font-black uppercase tracking-widest mb-2 flex items-center gap-1">
                  <Clock className="w-3 h-3" /> Tipo de Vaga
                </div>
                <div className="text-gray-900 font-bold capitalize">{job.type.replace('-', ' ')}</div>
              </div>
              <div className="bg-gray-50 p-6 rounded-2xl border border-gray-100">
                <div className="text-[10px] text-gray-400 font-black uppercase tracking-widest mb-2 flex items-center gap-1">
                  <Coins className="w-3 h-3" /> Salário
                </div>
                <div className="text-gray-900 font-bold">{job.salary || 'A combinar'}</div>
              </div>
            </div>

            <div className="space-y-10">
              <div>
                <h3 className="text-lg font-display font-black text-gray-900 mb-4 flex items-center gap-2">
                  <Info className="w-5 h-5 text-brand-primary" /> Descrição da Vaga
                </h3>
                <div className="text-gray-600 leading-relaxed whitespace-pre-wrap font-medium">
                  {job.description}
                </div>
              </div>

              <div className="pt-8 border-t border-gray-100 flex flex-col md:flex-row items-center justify-between gap-6">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-brand-primary/10 rounded-full flex items-center justify-center">
                    <Phone className="w-6 h-6 text-brand-primary" />
                  </div>
                  <div>
                    <div className="text-[10px] text-gray-400 font-black uppercase tracking-widest">Contato para Candidatura</div>
                    <div className="text-gray-900 font-black text-lg">{job.contact}</div>
                  </div>
                </div>
                <button 
                  onClick={() => window.open(`tel:${job.contact}`)}
                  className="w-full md:w-auto bg-brand-primary text-white px-10 py-4 rounded-2xl font-black shadow-xl shadow-brand-primary/20 hover:bg-brand-secondary transition-all active:scale-95"
                >
                  CANDIDATAR-SE AGORA
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {selectedMediaIndex !== null && job.media && (
        <div 
          className="fixed inset-0 z-[70] bg-black/95 flex items-center justify-center p-4 animate-in fade-in duration-300"
          onClick={() => setSelectedMediaIndex(null)}
        >
          <button 
            onClick={() => setSelectedMediaIndex(null)}
            className="absolute top-8 right-8 text-white/50 hover:text-white transition-colors"
          >
            <X className="w-10 h-10" />
          </button>
          
          <div className="max-w-5xl w-full max-h-[80vh] flex items-center justify-center" onClick={e => e.stopPropagation()}>
            {job.media[selectedMediaIndex].includes('.mp4') || job.media[selectedMediaIndex].includes('.mov') ? (
              <video 
                src={job.media[selectedMediaIndex]} 
                controls 
                autoPlay 
                className="max-w-full max-h-full rounded-2xl shadow-2xl" 
              />
            ) : (
              <img 
                src={job.media[selectedMediaIndex]} 
                className="max-w-full max-h-full object-contain rounded-2xl shadow-2xl" 
                referrerPolicy="no-referrer"
              />
            )}
          </div>

          {job.media.length > 1 && (
            <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex gap-3 overflow-x-auto p-4 max-w-full no-scrollbar">
              {job.media.map((m, idx) => (
                <button
                  key={idx}
                  onClick={(e) => { e.stopPropagation(); setSelectedMediaIndex(idx); }}
                  className={cn(
                    "w-16 h-16 rounded-xl overflow-hidden border-2 transition-all shrink-0",
                    selectedMediaIndex === idx ? "border-brand-primary scale-110 shadow-lg" : "border-transparent opacity-50 hover:opacity-100"
                  )}
                >
                  {m.includes('.mp4') || m.includes('.mov') ? (
                    <div className="w-full h-full bg-gray-800 flex items-center justify-center">
                      <Video className="w-4 h-4 text-white/50" />
                    </div>
                  ) : (
                    <img src={m} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const JobFormModal = ({ userProfile, onClose, initialData }: { 
  userProfile: UserProfile, 
  onClose: () => void,
  initialData: JobVacancy | null
}) => {
  const [formData, setFormData] = useState({
    title: initialData?.title || '',
    company: initialData?.company || '',
    description: initialData?.description || '',
    salary: initialData?.salary || '',
    location: initialData?.location || '',
    category: initialData?.category || '',
    type: initialData?.type || 'full-time' as JobVacancy['type'],
    contact: initialData?.contact || '',
  });
  const [mediaUrls, setMediaUrls] = useState<string[]>(initialData?.media || []);
  const { uploadFile, uploading, progress, error: uploadError } = useMediaUpload();
  const [submitting, setSubmitting] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    if (mediaUrls.length + files.length > 10) {
      alert('Você só pode carregar até 10 mídias por vaga.');
      return;
    }

    for (let i = 0; i < files.length; i++) {
      try {
        const url = await uploadFile(files[i], 'jobs');
        setMediaUrls(prev => [...prev, url]);
      } catch (err) {
        console.error('Erro no upload:', err);
      }
    }
  };

  const removeMedia = (index: number) => {
    setMediaUrls(prev => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const jobData = {
        title: formData.title,
        company: formData.company,
        description: formData.description,
        salary: formData.salary,
        location: formData.location,
        category: formData.category,
        type: formData.type,
        contact: formData.contact,
        media: mediaUrls,
        advertiserId: userProfile.uid,
        advertiserName: userProfile.displayName || userProfile.email,
        status: 'active',
        updatedAt: Timestamp.now(),
      };

      if (initialData) {
        await updateDoc(doc(db, 'jobs', initialData.id), jobData);
      } else {
        await addDoc(collection(db, 'jobs'), {
          ...jobData,
          createdAt: Timestamp.now(),
        });
      }
      onClose();
    } catch (error) {
      handleFirestoreError(error, initialData ? OperationType.UPDATE : OperationType.CREATE, initialData ? `jobs/${initialData.id}` : 'jobs');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
      <div className="bg-white rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl animate-in fade-in zoom-in duration-200">
        <div className="p-8 lg:p-10">
          <div className="flex justify-between items-center mb-10">
            <div>
              <h2 className="text-2xl font-display font-black text-gray-900">
                {initialData ? 'Editar Vaga' : 'Publicar Nova Vaga'}
              </h2>
              <div className="h-1 w-8 bg-brand-primary rounded-full mt-1"></div>
            </div>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600 p-2 rounded-xl hover:bg-gray-100 transition-all">
              <X className="w-6 h-6" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Título da Vaga</label>
                <input 
                  required
                  type="text"
                  value={formData.title}
                  onChange={e => setFormData({ ...formData, title: e.target.value })}
                  className="w-full px-5 py-4 rounded-2xl border border-gray-100 bg-gray-50 focus:bg-white focus:border-brand-primary outline-none transition-all font-bold"
                  placeholder="Ex: Desenvolvedor React"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Empresa</label>
                <input 
                  required
                  type="text"
                  value={formData.company}
                  onChange={e => setFormData({ ...formData, company: e.target.value })}
                  className="w-full px-5 py-4 rounded-2xl border border-gray-100 bg-gray-50 focus:bg-white focus:border-brand-primary outline-none transition-all font-bold"
                  placeholder="Nome da Empresa"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Categoria</label>
                <input 
                  required
                  type="text"
                  value={formData.category}
                  onChange={e => setFormData({ ...formData, category: e.target.value })}
                  className="w-full px-5 py-4 rounded-2xl border border-gray-100 bg-gray-50 focus:bg-white focus:border-brand-primary outline-none transition-all font-bold"
                  placeholder="Ex: Tecnologia, Vendas..."
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Tipo de Vaga</label>
                <select 
                  value={formData.type}
                  onChange={e => setFormData({ ...formData, type: e.target.value as JobVacancy['type'] })}
                  className="w-full px-5 py-4 rounded-2xl border border-gray-100 bg-gray-50 focus:bg-white focus:border-brand-primary outline-none transition-all font-bold"
                >
                  <option value="full-time">Tempo Inteiro</option>
                  <option value="part-time">Meio Período</option>
                  <option value="contract">Contrato</option>
                  <option value="internship">Estágio</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Localização</label>
                <input 
                  required
                  type="text"
                  value={formData.location}
                  onChange={e => setFormData({ ...formData, location: e.target.value })}
                  className="w-full px-5 py-4 rounded-2xl border border-gray-100 bg-gray-50 focus:bg-white focus:border-brand-primary outline-none transition-all font-bold"
                  placeholder="Ex: Luanda, Talatona"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Salário (Opcional)</label>
                <input 
                  type="text"
                  value={formData.salary}
                  onChange={e => setFormData({ ...formData, salary: e.target.value })}
                  className="w-full px-5 py-4 rounded-2xl border border-gray-100 bg-gray-50 focus:bg-white focus:border-brand-primary outline-none transition-all font-bold"
                  placeholder="Ex: 200.000 Kz ou A combinar"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Descrição da Vaga</label>
              <textarea 
                required
                rows={4}
                value={formData.description}
                onChange={e => setFormData({ ...formData, description: e.target.value })}
                className="w-full px-5 py-4 rounded-2xl border border-gray-100 bg-gray-50 focus:bg-white focus:border-brand-primary outline-none transition-all resize-none font-medium"
                placeholder="Descreva as responsabilidades da vaga..."
              />
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Contato para Candidatura</label>
              <input 
                required
                type="text"
                value={formData.contact}
                onChange={e => setFormData({ ...formData, contact: e.target.value })}
                className="w-full px-5 py-4 rounded-2xl border border-gray-100 bg-gray-50 focus:bg-white focus:border-brand-primary outline-none transition-all font-bold"
                placeholder="E-mail ou Telefone"
              />
            </div>

            <div className="space-y-4">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] flex items-center gap-2">
                <ImageIcon className="w-3 h-3" /> Fotos e Vídeos (Máx 10)
              </label>
              
              <div className="flex gap-2">
                <input 
                  type="text"
                  placeholder="Cole um link de imagem ou vídeo..."
                  className="flex-1 px-4 py-2 rounded-xl border border-gray-100 bg-gray-50 focus:bg-white focus:border-brand-primary outline-none transition-all text-sm"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const url = (e.target as HTMLInputElement).value.trim();
                      if (url && mediaUrls.length < 10) {
                        setMediaUrls(prev => [...prev, url]);
                        (e.target as HTMLInputElement).value = '';
                      }
                    }
                  }}
                />
                <button 
                  type="button"
                  onClick={(e) => {
                    const input = e.currentTarget.previousElementSibling as HTMLInputElement;
                    const url = input.value.trim();
                    if (url && mediaUrls.length < 10) {
                      setMediaUrls(prev => [...prev, url]);
                      input.value = '';
                    }
                  }}
                  className="px-4 py-2 bg-gray-100 text-gray-600 rounded-xl font-bold text-sm hover:bg-gray-200 transition-all"
                >
                  Adicionar Link
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
                {mediaUrls.map((url, idx) => (
                  <div key={idx} className="relative aspect-square rounded-2xl overflow-hidden group border border-gray-100">
                    {url.includes('.mp4') || url.includes('.mov') ? (
                      <div className="w-full h-full bg-gray-800 flex items-center justify-center">
                        <Video className="w-6 h-6 text-white/50" />
                      </div>
                    ) : (
                      <img src={url} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    )}
                    <button 
                      type="button"
                      onClick={() => removeMedia(idx)}
                      className="absolute top-1 right-1 bg-red-500 text-white p-1 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
                
                {mediaUrls.length < 10 && (
                  <label className="aspect-square rounded-2xl border-2 border-dashed border-gray-200 flex flex-col items-center justify-center gap-2 cursor-pointer hover:border-brand-primary hover:bg-brand-primary/5 transition-all">
                    <Upload className="w-6 h-6 text-gray-400" />
                    <span className="text-[10px] font-black text-gray-400 uppercase">Adicionar</span>
                    <input 
                      type="file" 
                      name="arquivo"
                      multiple 
                      accept="image/*,video/*" 
                      className="hidden" 
                      onChange={handleFileChange}
                      disabled={uploading}
                    />
                  </label>
                )}
              </div>

              {uploading && (
                <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
                  <div 
                    className="bg-brand-primary h-full transition-all duration-300" 
                    style={{ width: `${progress}%` }}
                  />
                </div>
              )}
              
              {uploadError && (
                <div className="flex items-center gap-2 text-red-500 text-xs font-bold">
                  <AlertCircle className="w-4 h-4" />
                  <span>Erro no upload: {uploadError}</span>
                </div>
              )}
            </div>

            <button 
              disabled={submitting}
              type="submit"
              className="w-full bg-brand-primary text-white py-5 rounded-2xl font-black uppercase tracking-widest shadow-xl shadow-brand-primary/20 hover:bg-brand-secondary transition-all disabled:opacity-50"
            >
              {submitting ? 'PUBLICANDO...' : initialData ? 'SALVAR ALTERAÇÕES' : 'PUBLICAR VAGA'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

const EventDetailModal = ({ event, onClose }: { event: EventAd; onClose: () => void }) => {
  const [selectedMediaIndex, setSelectedMediaIndex] = useState<number | null>(null);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl w-full max-w-4xl max-h-[90vh] overflow-y-auto shadow-2xl animate-in zoom-in duration-300">
        <div className="p-8 lg:p-12">
          <div className="flex justify-between items-start mb-8">
            <div className="flex items-center gap-4">
              <div className="bg-brand-primary/10 p-3 rounded-2xl">
                <Info className="w-6 h-6 text-brand-primary" />
              </div>
              <h2 className="text-2xl md:text-3xl font-display font-black text-gray-900 leading-tight">{event.title}</h2>
            </div>
            <div className="flex items-center gap-2">
              <ShareMenu 
                title={event.title} 
                url={`${window.location.origin}/event/${event.id}`} 
              />
              <button 
                onClick={onClose}
                className="text-gray-400 hover:text-gray-600 p-2 rounded-xl hover:bg-gray-100 transition-all"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
          </div>

          <div className="animate-in fade-in duration-500">
            {event.media && event.media.length > 0 && (
              <div className="mb-12">
                <MediaGrid media={event.media} onSelect={setSelectedMediaIndex} />
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-12">
              <div className="bg-gray-50 p-6 rounded-2xl border border-gray-100">
                <div className="text-[10px] text-gray-400 font-black uppercase tracking-widest mb-2 flex items-center gap-1">
                  <MapPin className="w-3 h-3" /> Localização
                </div>
                <div className="text-gray-900 font-bold">{event.location}</div>
              </div>
              <div className="bg-gray-50 p-6 rounded-2xl border border-gray-100">
                <div className="text-[10px] text-gray-400 font-black uppercase tracking-widest mb-2 flex items-center gap-1">
                  <Coins className="w-3 h-3" /> Preço
                </div>
                <div className="text-gray-900 font-bold">{event.price || 'GRÁTIS'}</div>
              </div>
              <div className="bg-gray-50 p-6 rounded-2xl border border-gray-100">
                <div className="text-[10px] text-gray-400 font-black uppercase tracking-widest mb-2 flex items-center gap-1">
                  <Clock className="w-3 h-3" /> Data de Publicação
                </div>
                <div className="text-gray-900 font-bold">{event.createdAt.toDate().toLocaleDateString('pt-AO')}</div>
              </div>
            </div>

            <div className="space-y-10">
              <div>
                <h3 className="text-lg font-display font-black text-gray-900 mb-4 flex items-center gap-2">
                  <Info className="w-5 h-5 text-brand-primary" /> Descrição do Evento
                </h3>
                <div className="text-gray-600 leading-relaxed whitespace-pre-wrap font-medium">
                  {event.description || 'Sem descrição detalhada disponível.'}
                </div>
              </div>

              <div className="pt-8 border-t border-gray-100 flex flex-col md:flex-row items-center justify-between gap-6">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-brand-primary/10 rounded-full flex items-center justify-center">
                    <Phone className="w-6 h-6 text-brand-primary" />
                  </div>
                  <div>
                    <div className="text-[10px] text-gray-400 font-black uppercase tracking-widest">Contato Direto</div>
                    <div className="text-gray-900 font-black text-lg">{event.contact}</div>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-4 bg-gray-50 rounded-2xl border border-gray-100 min-w-[200px]">
                  <div className="w-10 h-10 rounded-xl bg-brand-primary flex items-center justify-center text-white font-black text-sm shadow-inner">
                    {event.advertiserName?.[0] || 'A'}
                  </div>
                  <div>
                    <div className="text-[10px] text-gray-400 font-black uppercase tracking-widest">Anunciante</div>
                    <div className="font-bold text-gray-900 text-sm">{event.advertiserName}</div>
                  </div>
                </div>
              </div>
              
              <button 
                onClick={() => window.open(`tel:${event.contact}`)}
                className="w-full bg-brand-accent text-white py-5 rounded-2xl font-black text-lg hover:bg-brand-accent/90 transition-all shadow-xl shadow-brand-accent/20 flex items-center justify-center gap-3 active:scale-95"
              >
                ENTRAR EM CONTATO AGORA
              </button>
            </div>
          </div>
        </div>
      </div>

      {selectedMediaIndex !== null && event.media && (
        <div 
          className="fixed inset-0 z-[70] bg-black/95 flex items-center justify-center p-4 animate-in fade-in duration-300"
          onClick={() => setSelectedMediaIndex(null)}
        >
          <button 
            onClick={() => setSelectedMediaIndex(null)}
            className="absolute top-8 right-8 text-white/50 hover:text-white transition-colors"
          >
            <X className="w-10 h-10" />
          </button>
          
          <div className="max-w-5xl w-full max-h-[80vh] flex items-center justify-center" onClick={e => e.stopPropagation()}>
            {event.media[selectedMediaIndex].includes('.mp4') || event.media[selectedMediaIndex].includes('.mov') ? (
              <video 
                src={event.media[selectedMediaIndex]} 
                controls 
                autoPlay 
                className="max-w-full max-h-full rounded-2xl shadow-2xl" 
              />
            ) : (
              <img 
                src={event.media[selectedMediaIndex]} 
                className="max-w-full max-h-full object-contain rounded-2xl shadow-2xl" 
                referrerPolicy="no-referrer"
              />
            )}
          </div>

          {event.media.length > 1 && (
            <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex gap-3 overflow-x-auto p-4 max-w-full no-scrollbar">
              {event.media.map((m, idx) => (
                <button
                  key={idx}
                  onClick={(e) => { e.stopPropagation(); setSelectedMediaIndex(idx); }}
                  className={cn(
                    "w-16 h-16 rounded-xl overflow-hidden border-2 transition-all shrink-0",
                    selectedMediaIndex === idx ? "border-brand-primary scale-110 shadow-lg" : "border-transparent opacity-50 hover:opacity-100"
                  )}
                >
                  {m.includes('.mp4') || m.includes('.mov') ? (
                    <div className="w-full h-full bg-gray-800 flex items-center justify-center">
                      <Video className="w-4 h-4 text-white/50" />
                    </div>
                  ) : (
                    <img src={m} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// --- Pages ---

const HomePage = () => {
  const [events, setEvents] = useState<EventAd[]>([]);
  const [jobs, setJobs] = useState<JobVacancy[]>([]);
  const [activeTab, setActiveTab] = useState<'events' | 'jobs'>('events');
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedEvent, setSelectedEvent] = useState<EventAd | null>(null);
  const [selectedJob, setSelectedJob] = useState<JobVacancy | null>(null);
  const [notification, setNotification] = useState<{ message: string, type: 'success' | 'info' } | null>(null);
  
  const { id: urlId } = useParams<{ id: string }>();
  const location = useLocation();
  const initialEventsLoaded = useRef(false);
  const initialJobsLoaded = useRef(false);
  const lastEventId = useRef<string | null>(null);
  const lastJobId = useRef<string | null>(null);

  useEffect(() => {
    if (urlId && (events.length > 0 || jobs.length > 0)) {
      if (location.pathname.startsWith('/event/')) {
        const event = events.find(e => e.id === urlId);
        if (event) setSelectedEvent(event);
      } else if (location.pathname.startsWith('/job/')) {
        const job = jobs.find(j => j.id === urlId);
        if (job) setSelectedJob(job);
      }
    }
  }, [urlId, events, jobs, location.pathname]);

  useEffect(() => {
    setLoading(true);
    const eventsQuery = query(collection(db, 'events'), where('status', '==', 'active'), orderBy('createdAt', 'desc'));
    const jobsQuery = query(collection(db, 'jobs'), where('status', '==', 'active'), orderBy('createdAt', 'desc'));

    const unsubEvents = onSnapshot(eventsQuery, (snapshot) => {
      const evs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as EventAd));
      
      if (initialEventsLoaded.current && evs.length > 0 && evs[0].id !== lastEventId.current) {
        setNotification({ message: `Novo evento: ${evs[0].title}`, type: 'info' });
      }
      
      if (evs.length > 0) {
        lastEventId.current = evs[0].id;
      }
      initialEventsLoaded.current = true;
      setEvents(evs);
      if (activeTab === 'events') setLoading(false);
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'events'));

    const unsubJobs = onSnapshot(jobsQuery, (snapshot) => {
      const jbs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as JobVacancy));
      
      if (initialJobsLoaded.current && jbs.length > 0 && jbs[0].id !== lastJobId.current) {
        setNotification({ message: `Nova vaga: ${jbs[0].title} na ${jbs[0].company}`, type: 'info' });
      }
      
      if (jbs.length > 0) {
        lastJobId.current = jbs[0].id;
      }
      initialJobsLoaded.current = true;
      setJobs(jbs);
      if (activeTab === 'jobs') setLoading(false);
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'jobs'));

    return () => {
      unsubEvents();
      unsubJobs();
    };
  }, [activeTab]);

  const filteredEvents = events.filter(event => 
    event.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    event.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    event.location.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredJobs = jobs.filter(job => 
    job.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    job.company.toLowerCase().includes(searchTerm.toLowerCase()) ||
    job.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
    job.location.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="min-h-screen pb-20">
      {/* Hero Section inspired by Jobartis */}
      <section className="hero-gradient py-20 px-4">
        <div className="max-w-5xl mx-auto text-center">
          <h1 className="text-4xl md:text-6xl font-display font-black text-white mb-6 tracking-tight animate-in slide-in-from-top duration-700">
            {activeTab === 'events' ? 'Encontre os melhores ' : 'Encontre o seu próximo '}
            <span className="text-brand-accent">{activeTab === 'events' ? 'eventos' : 'emprego'}</span> em Angola
          </h1>
          <p className="text-white/80 text-lg md:text-xl mb-12 max-w-2xl mx-auto font-medium">
            {activeTab === 'events' 
              ? 'Milhares de pessoas buscam e publicam eventos todos os dias no EventHub.'
              : 'Conectamos talentos às melhores oportunidades de trabalho em todo o país.'}
          </p>
          
          <div className="max-w-3xl mx-auto bg-white p-2 rounded-2xl shadow-2xl flex flex-col md:flex-row gap-2 animate-in fade-in zoom-in duration-500">
            <div className="flex-1 relative group">
              <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none">
                <Search className="w-5 h-5 text-gray-400" />
              </div>
              <input 
                type="text"
                placeholder={activeTab === 'events' ? "O que você está procurando?" : "Cargo, empresa ou palavra-chave"}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-12 pr-4 py-4 rounded-xl border-none focus:ring-0 outline-none text-gray-900 font-medium placeholder:text-gray-400"
              />
            </div>
            <div className="hidden md:block w-px bg-gray-100 my-2"></div>
            <div className="flex-1 relative group">
              <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none">
                <MapPin className="w-5 h-5 text-gray-400" />
              </div>
              <input 
                type="text"
                placeholder="Onde? (Luanda, Kilamba...)"
                className="w-full pl-12 pr-4 py-4 rounded-xl border-none focus:ring-0 outline-none text-gray-900 font-medium placeholder:text-gray-400"
              />
            </div>
            <button className="bg-brand-accent hover:bg-brand-accent/90 text-white px-8 py-4 rounded-xl font-black transition-all active:scale-95 shadow-lg shadow-brand-accent/20">
              PESQUISAR
            </button>
          </div>

          <div className="mt-12 flex justify-center gap-4">
            <button 
              onClick={() => setActiveTab('events')}
              className={cn(
                "flex items-center gap-2 px-8 py-3 rounded-2xl font-black transition-all",
                activeTab === 'events' 
                  ? "bg-white text-brand-primary shadow-xl" 
                  : "bg-white/10 text-white hover:bg-white/20"
              )}
            >
              <Calendar className="w-5 h-5" />
              EVENTOS
            </button>
            <button 
              onClick={() => setActiveTab('jobs')}
              className={cn(
                "flex items-center gap-2 px-8 py-3 rounded-2xl font-black transition-all",
                activeTab === 'jobs' 
                  ? "bg-white text-brand-primary shadow-xl" 
                  : "bg-white/10 text-white hover:bg-white/20"
              )}
            >
              <Briefcase className="w-5 h-5" />
              EMPREGOS
            </button>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 mt-12">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-2xl font-display font-black text-gray-900">
              {activeTab === 'events' ? 'Eventos em Destaque' : 'Últimas Vagas de Emprego'}
            </h2>
            <div className="h-1.5 w-12 bg-brand-accent rounded-full mt-1"></div>
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-20">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-brand-primary"></div>
          </div>
        ) : (activeTab === 'events' ? filteredEvents : filteredJobs).length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {activeTab === 'events' ? (
              filteredEvents.map(event => (
                <EventCard 
                  key={event.id} 
                  event={event} 
                  onClick={(ev) => setSelectedEvent(ev)}
                />
              ))
            ) : (
              filteredJobs.map(job => (
                <JobCard 
                  key={job.id} 
                  job={job} 
                  onClick={(jb) => setSelectedJob(jb)}
                />
              ))
            )}
          </div>
        ) : (
          <div className="text-center py-20 bg-white rounded-3xl border border-gray-100 shadow-sm">
            <Search className="w-16 h-16 text-gray-200 mx-auto mb-4" />
            <h3 className="text-xl font-display font-bold text-gray-900">Nenhum resultado encontrado</h3>
            <p className="text-gray-400 max-w-xs mx-auto mt-2">Tente buscar por termos diferentes ou explore outras categorias.</p>
            <button 
              onClick={() => setSearchTerm('')}
              className="mt-6 text-brand-primary font-bold hover:underline"
            >
              Limpar pesquisa
            </button>
          </div>
        )}
      </div>

      {/* How it works section */}
      <section className="bg-gray-50 py-24 mt-24">
        <div className="max-w-7xl mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-display font-black text-gray-900 mb-4">Como funciona o EventHub?</h2>
            <p className="text-gray-500 max-w-2xl mx-auto font-medium">A plataforma mais simples e eficiente para gerir e encontrar oportunidades em Angola.</p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
            <div className="text-center group">
              <div className="w-20 h-20 bg-white rounded-3xl shadow-xl shadow-gray-200 flex items-center justify-center mx-auto mb-8 group-hover:scale-110 transition-transform duration-300">
                <Plus className="w-10 h-10 text-brand-primary" />
              </div>
              <h3 className="text-xl font-display font-black text-gray-900 mb-4">Crie seu Anúncio</h3>
              <p className="text-gray-500 leading-relaxed font-medium">Publique seu evento ou vaga de emprego em minutos com todas as informações necessárias.</p>
            </div>
            
            <div className="text-center group">
              <div className="w-20 h-20 bg-white rounded-3xl shadow-xl shadow-gray-200 flex items-center justify-center mx-auto mb-8 group-hover:scale-110 transition-transform duration-300">
                <Search className="w-10 h-10 text-brand-accent" />
              </div>
              <h3 className="text-xl font-display font-black text-gray-900 mb-4">Seja Encontrado</h3>
              <p className="text-gray-500 leading-relaxed font-medium">Milhares de pessoas buscam oportunidades diariamente em nossa plataforma otimizada.</p>
            </div>
            
            <div className="text-center group">
              <div className="w-20 h-20 bg-white rounded-3xl shadow-xl shadow-gray-200 flex items-center justify-center mx-auto mb-8 group-hover:scale-110 transition-transform duration-300">
                <Phone className="w-10 h-10 text-brand-secondary" />
              </div>
              <h3 className="text-xl font-display font-black text-gray-900 mb-4">Conecte-se Direto</h3>
              <p className="text-gray-500 leading-relaxed font-medium">Os interessados entram em contato diretamente com você via telefone ou WhatsApp.</p>
            </div>
          </div>
        </div>
      </section>

      {selectedEvent && (
        <EventDetailModal 
          event={selectedEvent} 
          onClose={() => setSelectedEvent(null)} 
        />
      )}

      {selectedJob && (
        <JobDetailModal 
          job={selectedJob} 
          onClose={() => setSelectedJob(null)} 
        />
      )}

      {notification && (
        <Toast 
          message={notification.message} 
          type={notification.type} 
          onClose={() => setNotification(null)} 
        />
      )}
    </div>
  );
};

const DashboardPage = ({ userProfile }: { userProfile: UserProfile }) => {
  const [events, setEvents] = useState<EventAd[]>([]);
  const [jobs, setJobs] = useState<JobVacancy[]>([]);
  const [activeTab, setActiveTab] = useState<'events' | 'jobs'>('events');
  const [loading, setLoading] = useState(true);
  const [isEventFormOpen, setIsEventFormOpen] = useState(false);
  const [isJobFormOpen, setIsJobFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventAd | null>(null);
  const [editingJob, setEditingJob] = useState<JobVacancy | null>(null);

  useEffect(() => {
    setLoading(true);
    const eventsQuery = query(
      collection(db, 'events'), 
      where('advertiserId', '==', userProfile.uid),
      orderBy('createdAt', 'desc')
    );
    const jobsQuery = query(
      collection(db, 'jobs'), 
      where('advertiserId', '==', userProfile.uid),
      orderBy('createdAt', 'desc')
    );

    const unsubEvents = onSnapshot(eventsQuery, (snapshot) => {
      const evs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as EventAd));
      setEvents(evs);
      if (activeTab === 'events') setLoading(false);
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'events'));

    const unsubJobs = onSnapshot(jobsQuery, (snapshot) => {
      const jbs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as JobVacancy));
      setJobs(jbs);
      if (activeTab === 'jobs') setLoading(false);
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'jobs'));

    return () => {
      unsubEvents();
      unsubJobs();
    };
  }, [userProfile.uid, activeTab]);

  const handleDeleteEvent = async (id: string) => {
    if (!window.confirm('Tem certeza que deseja excluir este evento?')) return;
    try {
      await deleteDoc(doc(db, 'events', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `events/${id}`);
    }
  };

  const handleDeleteJob = async (id: string) => {
    if (!window.confirm('Tem certeza que deseja excluir esta vaga?')) return;
    try {
      await deleteDoc(doc(db, 'jobs', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `jobs/${id}`);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-12">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-12">
        <div>
          <h1 className="text-3xl font-display font-black text-gray-900 mb-2">Painel do Anunciante</h1>
          <p className="text-gray-500 font-medium">Gerencie seus anúncios de eventos e empregos em um só lugar.</p>
        </div>
        <div className="flex gap-4 w-full md:w-auto">
          <button 
            onClick={() => { setEditingEvent(null); setIsEventFormOpen(true); }}
            className="flex-1 md:flex-none flex items-center gap-2 bg-brand-primary text-white px-6 py-4 rounded-2xl hover:bg-brand-secondary transition-all shadow-xl shadow-brand-primary/20 active:scale-95 font-black justify-center"
          >
            <Plus className="w-5 h-5" />
            NOVO EVENTO
          </button>
          <button 
            onClick={() => { setEditingJob(null); setIsJobFormOpen(true); }}
            className="flex-1 md:flex-none flex items-center gap-2 bg-brand-accent text-white px-6 py-4 rounded-2xl hover:bg-brand-accent/90 transition-all shadow-xl shadow-brand-accent/20 active:scale-95 font-black justify-center"
          >
            <Plus className="w-5 h-5" />
            NOVA VAGA
          </button>
        </div>
      </div>

      {/* Tabs inspired by Jobartis */}
      <div className="flex border-b border-gray-100 mb-10">
        <button 
          onClick={() => setActiveTab('events')}
          className={cn(
            "px-8 py-4 font-black text-sm transition-all border-b-4",
            activeTab === 'events' 
              ? "border-brand-primary text-brand-primary" 
              : "border-transparent text-gray-400 hover:text-gray-600"
          )}
        >
          MEUS EVENTOS ({events.length})
        </button>
        <button 
          onClick={() => setActiveTab('jobs')}
          className={cn(
            "px-8 py-4 font-black text-sm transition-all border-b-4",
            activeTab === 'jobs' 
              ? "border-brand-primary text-brand-primary" 
              : "border-transparent text-gray-400 hover:text-gray-600"
          )}
        >
          MINHAS VAGAS ({jobs.length})
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-brand-primary"></div>
        </div>
      ) : (activeTab === 'events' ? events : jobs).length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {activeTab === 'events' ? (
            events.map(event => (
              <EventCard 
                key={event.id} 
                event={event} 
                isOwner 
                onDelete={handleDeleteEvent}
                onEdit={(ev) => { setEditingEvent(ev); setIsEventFormOpen(true); }}
              />
            ))
          ) : (
            jobs.map(job => (
              <JobCard 
                key={job.id} 
                job={job} 
                isOwner 
                onDelete={handleDeleteJob}
                onEdit={(jb) => { setEditingJob(jb); setIsJobFormOpen(true); }}
              />
            ))
          )}
        </div>
      ) : (
        <div className="text-center py-20 bg-white rounded-3xl border border-gray-100 shadow-sm">
          <Plus className="w-16 h-16 text-gray-100 mx-auto mb-4" />
          <h3 className="text-xl font-display font-bold text-gray-900">
            Você ainda não criou {activeTab === 'events' ? 'eventos' : 'vagas'}
          </h3>
          <p className="text-gray-400 max-w-xs mx-auto mt-2">
            Comece a anunciar agora mesmo para alcançar milhares de pessoas em Angola.
          </p>
          <button 
            onClick={() => activeTab === 'events' ? setIsEventFormOpen(true) : setIsJobFormOpen(true)}
            className="mt-8 bg-brand-primary text-white px-8 py-3 rounded-xl font-bold hover:bg-brand-secondary transition-all"
          >
            Criar meu primeiro anúncio
          </button>
        </div>
      )}

      {isEventFormOpen && (
        <EventFormModal 
          userProfile={userProfile} 
          onClose={() => setIsEventFormOpen(false)} 
          initialData={editingEvent}
        />
      )}

      {isJobFormOpen && (
        <JobFormModal 
          userProfile={userProfile} 
          onClose={() => setIsJobFormOpen(false)} 
          initialData={editingJob}
        />
      )}
    </div>
  );
};

const EventFormModal = ({ userProfile, onClose, initialData }: { 
  userProfile: UserProfile, 
  onClose: () => void,
  initialData: EventAd | null
}) => {
  const [formData, setFormData] = useState({
    title: initialData?.title || '',
    description: initialData?.description || '',
    price: initialData?.price || '',
    location: initialData?.location || '',
    contact: initialData?.contact || '',
  });
  const [mediaUrls, setMediaUrls] = useState<string[]>(initialData?.media || []);
  const { uploadFile, uploading, progress, error: uploadError } = useMediaUpload();
  const [submitting, setSubmitting] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    if (mediaUrls.length + files.length > 10) {
      alert('Você só pode carregar até 10 mídias por evento.');
      return;
    }

    for (let i = 0; i < files.length; i++) {
      try {
        const url = await uploadFile(files[i], 'events');
        setMediaUrls(prev => [...prev, url]);
      } catch (err) {
        console.error('Erro no upload:', err);
      }
    }
  };

  const removeMedia = (index: number) => {
    setMediaUrls(prev => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const eventData = {
        title: formData.title,
        description: formData.description,
        price: formData.price,
        location: formData.location,
        contact: formData.contact,
        media: mediaUrls,
        advertiserId: userProfile.uid,
        advertiserName: userProfile.displayName || userProfile.email,
        status: 'active',
        updatedAt: Timestamp.now(),
      };

      if (initialData) {
        await updateDoc(doc(db, 'events', initialData.id), eventData);
      } else {
        await addDoc(collection(db, 'events'), {
          ...eventData,
          createdAt: Timestamp.now(),
        });
      }
      onClose();
    } catch (error) {
      handleFirestoreError(error, initialData ? OperationType.UPDATE : OperationType.CREATE, initialData ? `events/${initialData.id}` : 'events');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
      <div className="bg-white rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl animate-in fade-in zoom-in duration-200">
        <div className="p-8 lg:p-10">
          <div className="flex justify-between items-center mb-10">
            <div>
              <h2 className="text-2xl font-display font-black text-gray-900">
                {initialData ? 'Editar Evento' : 'Publicar Novo Evento'}
              </h2>
              <div className="h-1 w-8 bg-brand-accent rounded-full mt-1"></div>
            </div>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600 p-2 rounded-xl hover:bg-gray-100 transition-all">
              <X className="w-6 h-6" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-8">
            <div className="space-y-2">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Título do Evento</label>
              <input 
                required
                type="text"
                value={formData.title}
                onChange={e => setFormData({ ...formData, title: e.target.value })}
                className="w-full px-5 py-4 rounded-2xl border border-gray-100 bg-gray-50 focus:bg-white focus:border-brand-primary focus:ring-4 focus:ring-brand-primary/5 outline-none transition-all font-bold text-gray-900 placeholder:text-gray-300"
                placeholder="Ex: Grande Show de Kuduro no Kilamba"
              />
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Descrição Detalhada</label>
              <textarea 
                rows={4}
                value={formData.description}
                onChange={e => setFormData({ ...formData, description: e.target.value })}
                className="w-full px-5 py-4 rounded-2xl border border-gray-100 bg-gray-50 focus:bg-white focus:border-brand-primary focus:ring-4 focus:ring-brand-primary/5 outline-none transition-all resize-none font-medium text-gray-700 placeholder:text-gray-300"
                placeholder="Descreva o evento, horários, atrações e regras..."
              />
            </div>

            <div className="space-y-4">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] flex items-center gap-2">
                <ImageIcon className="w-3 h-3" /> Fotos e Vídeos (Máx 10)
              </label>
              
              <div className="flex gap-2">
                <input 
                  type="text"
                  placeholder="Cole um link de imagem ou vídeo..."
                  className="flex-1 px-4 py-2 rounded-xl border border-gray-100 bg-gray-50 focus:bg-white focus:border-brand-primary outline-none transition-all text-sm"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const url = (e.target as HTMLInputElement).value.trim();
                      if (url && mediaUrls.length < 10) {
                        setMediaUrls(prev => [...prev, url]);
                        (e.target as HTMLInputElement).value = '';
                      }
                    }
                  }}
                />
                <button 
                  type="button"
                  onClick={(e) => {
                    const input = e.currentTarget.previousElementSibling as HTMLInputElement;
                    const url = input.value.trim();
                    if (url && mediaUrls.length < 10) {
                      setMediaUrls(prev => [...prev, url]);
                      input.value = '';
                    }
                  }}
                  className="px-4 py-2 bg-gray-100 text-gray-600 rounded-xl font-bold text-sm hover:bg-gray-200 transition-all"
                >
                  Adicionar Link
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
                {mediaUrls.map((url, idx) => (
                  <div key={idx} className="relative aspect-square rounded-2xl overflow-hidden group border border-gray-100">
                    {url.includes('.mp4') || url.includes('.mov') ? (
                      <div className="w-full h-full bg-gray-800 flex items-center justify-center">
                        <Video className="w-6 h-6 text-white/50" />
                      </div>
                    ) : (
                      <img src={url} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    )}
                    <button 
                      type="button"
                      onClick={() => removeMedia(idx)}
                      className="absolute top-1 right-1 bg-red-500 text-white p-1 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
                
                {mediaUrls.length < 10 && (
                  <label className="aspect-square rounded-2xl border-2 border-dashed border-gray-200 flex flex-col items-center justify-center gap-2 cursor-pointer hover:border-brand-primary hover:bg-brand-primary/5 transition-all">
                    <Upload className="w-6 h-6 text-gray-400" />
                    <span className="text-[10px] font-black text-gray-400 uppercase">Adicionar</span>
                    <input 
                      type="file" 
                      name="arquivo"
                      multiple 
                      accept="image/*,video/*" 
                      className="hidden" 
                      onChange={handleFileChange}
                      disabled={uploading}
                    />
                  </label>
                )}
              </div>

              {uploading && (
                <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
                  <div 
                    className="bg-brand-primary h-full transition-all duration-300" 
                    style={{ width: `${progress}%` }}
                  />
                </div>
              )}
              
              {uploadError && (
                <div className="flex items-center gap-2 text-red-500 text-xs font-bold">
                  <AlertCircle className="w-4 h-4" />
                  <span>Erro no upload: {uploadError}</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] flex items-center gap-1">
                  <DollarSign className="w-3 h-3" /> Preço do Ingresso
                </label>
                <div className="relative">
                  <input 
                    required
                    type="text"
                    value={formData.price}
                    onChange={e => setFormData({ ...formData, price: e.target.value })}
                    className="w-full px-5 py-4 rounded-2xl border border-gray-100 bg-gray-50 focus:bg-white focus:border-brand-primary focus:ring-4 focus:ring-brand-primary/5 outline-none transition-all font-black text-gray-900 placeholder:text-gray-300"
                    placeholder="Ex: 5.000 Kz ou Grátis"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] flex items-center gap-1">
                  <Phone className="w-3 h-3" /> Contato para Reservas
                </label>
                <input 
                  required
                  type="text"
                  value={formData.contact}
                  onChange={e => setFormData({ ...formData, contact: e.target.value })}
                  className="w-full px-5 py-4 rounded-2xl border border-gray-100 bg-gray-50 focus:bg-white focus:border-brand-primary focus:ring-4 focus:ring-brand-primary/5 outline-none transition-all font-bold text-gray-900 placeholder:text-gray-300"
                  placeholder={PHONE_PLACEHOLDER}
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] flex items-center gap-1">
                <MapPin className="w-3 h-3" /> Local do Evento
              </label>
              <input 
                required
                type="text"
                value={formData.location}
                onChange={e => setFormData({ ...formData, location: e.target.value })}
                className="w-full px-5 py-4 rounded-2xl border border-gray-100 bg-gray-50 focus:bg-white focus:border-brand-primary focus:ring-4 focus:ring-brand-primary/5 outline-none transition-all font-bold text-gray-900 placeholder:text-gray-300"
                placeholder="Província, Município ou Local específico"
              />
            </div>

            <div className="flex gap-4 pt-6">
              <button 
                type="button"
                onClick={onClose}
                className="flex-1 py-4 rounded-2xl border border-gray-100 text-gray-400 font-black uppercase tracking-widest hover:bg-gray-50 transition-all"
              >
                Cancelar
              </button>
              <button 
                type="submit"
                disabled={submitting}
                className="flex-[2] py-4 rounded-2xl bg-brand-primary text-white font-black uppercase tracking-widest hover:bg-brand-secondary transition-all shadow-xl shadow-brand-primary/20 disabled:opacity-50 active:scale-95"
              >
                {submitting ? 'PROCESSANDO...' : (initialData ? 'SALVAR ALTERAÇÕES' : 'PUBLICAR AGORA')}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

// --- Main App ---

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setLoading(true);
      if (firebaseUser) {
        setUser(firebaseUser);
        // Fetch or create profile
        const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
        if (userDoc.exists()) {
          setUserProfile(userDoc.data() as UserProfile);
        } else {
          const newProfile: UserProfile = {
            uid: firebaseUser.uid,
            email: firebaseUser.email!,
            displayName: firebaseUser.displayName || '',
            photoURL: firebaseUser.photoURL || '',
            role: 'advertiser',
            createdAt: Timestamp.now()
          };
          await setDoc(doc(db, 'users', firebaseUser.uid), newProfile);
          setUserProfile(newProfile);
        }
      } else {
        setUser(null);
        setUserProfile(null);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const handleLogin = async () => {
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error('Login error:', error);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-6">
          <div className="relative">
            <div className="w-16 h-16 border-4 border-brand-primary/20 rounded-full"></div>
            <div className="absolute top-0 left-0 w-16 h-16 border-4 border-brand-primary border-t-transparent rounded-full animate-spin"></div>
          </div>
          <div className="flex flex-col items-center gap-1">
            <h2 className="text-2xl font-display font-black text-brand-secondary tracking-tight">EventHub</h2>
            <p className="text-gray-400 text-xs font-black uppercase tracking-[0.3em] animate-pulse">Carregando...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <Router>
      <div className="min-h-screen bg-white text-gray-900 font-sans selection:bg-indigo-100 selection:text-indigo-900">
        <Navbar userProfile={userProfile} onLogin={handleLogin} onLogout={handleLogout} />
        
        <main>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/event/:id" element={<HomePage />} />
            <Route path="/job/:id" element={<HomePage />} />
            <Route 
              path="/dashboard" 
              element={userProfile ? <DashboardPage userProfile={userProfile} /> : <Navigate to="/" />} 
            />
          </Routes>
        </main>

        <footer className="bg-brand-secondary text-white pt-20 pb-10">
          <div className="max-w-7xl mx-auto px-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-12 mb-16">
              <div className="col-span-1 md:col-span-1">
                <div className="flex items-center gap-2 text-2xl font-display font-black text-white mb-6">
                  <Calendar className="w-8 h-8 text-brand-accent" />
                  <span>EventHub</span>
                </div>
                <p className="text-white/60 text-sm leading-relaxed font-medium">
                  A maior plataforma de gestão e divulgação de eventos em Angola. Conectamos organizadores e público de forma simples e eficiente.
                </p>
              </div>
              
              <div>
                <h4 className="font-display font-black text-sm uppercase tracking-widest mb-6 text-brand-accent">Plataforma</h4>
                <ul className="space-y-4 text-white/70 text-sm font-bold">
                  <li><a href="#" className="hover:text-white transition-colors">Sobre Nós</a></li>
                  <li><a href="#" className="hover:text-white transition-colors">Como Funciona</a></li>
                  <li><a href="#" className="hover:text-white transition-colors">Preços</a></li>
                  <li><a href="#" className="hover:text-white transition-colors">Blog</a></li>
                </ul>
              </div>
              
              <div>
                <h4 className="font-display font-black text-sm uppercase tracking-widest mb-6 text-brand-accent">Suporte</h4>
                <ul className="space-y-4 text-white/70 text-sm font-bold">
                  <li><a href="#" className="hover:text-white transition-colors">Centro de Ajuda</a></li>
                  <li><a href="#" className="hover:text-white transition-colors">Termos de Uso</a></li>
                  <li><a href="#" className="hover:text-white transition-colors">Privacidade</a></li>
                  <li><a href="#" className="hover:text-white transition-colors">Contato</a></li>
                </ul>
              </div>
              
              <div>
                <h4 className="font-display font-black text-sm uppercase tracking-widest mb-6 text-brand-accent">Newsletter</h4>
                <p className="text-white/60 text-xs mb-4 font-medium">Receba os melhores eventos diretamente no seu e-mail.</p>
                <div className="flex gap-2">
                  <input 
                    type="email" 
                    placeholder="Seu e-mail" 
                    className="bg-white/10 border-none rounded-xl px-4 py-2 text-sm w-full focus:ring-1 focus:ring-brand-accent outline-none"
                  />
                  <button className="bg-brand-accent text-white p-2 rounded-xl hover:bg-brand-accent/90 transition-all">
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </div>
              </div>
            </div>
            
            <div className="pt-8 border-t border-white/10 flex flex-col md:flex-row justify-between items-center gap-4 text-white/40 text-xs font-bold">
              <div>&copy; {new Date().getFullYear()} EventHub. Todos os direitos reservados.</div>
              <div className="flex items-center gap-6">
                <a href="#" className="hover:text-white transition-colors">Facebook</a>
                <a href="#" className="hover:text-white transition-colors">Instagram</a>
                <a href="#" className="hover:text-white transition-colors">LinkedIn</a>
              </div>
              <div>Feito com ❤️ em Angola</div>
            </div>
          </div>
        </footer>
      </div>
    </Router>
  );
}
