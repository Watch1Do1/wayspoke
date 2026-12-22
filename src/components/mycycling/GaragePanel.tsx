import React, { useState } from 'react';
import { Bike as BikeIcon, ClipboardList, Lock, Package, Plus, Trash2, Wrench } from 'lucide-react';
import {
  Bike,
  BikeComponent,
  CyclingDiscipline,
  GearCategory,
  GearItem,
  ServiceLogEntry,
  Visibility,
} from '../../types/domain';
import { useApp } from '../../store/AppContext';
import { DEMO_PHOTO_LIBRARY, MEDIA_ASSETS } from '../../data/assets';
import {
  ConfirmDialog,
  EmptyState,
  INPUT_CLASS,
  LABEL_CLASS,
  Modal,
  SafeImage,
  SELECT_CLASS,
  VisibilityMeta,
} from '../ui/Primitives';
import { formatEventDate, uid } from '../../utils/format';

function localTodayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

const BIKE_TYPES: CyclingDiscipline[] = [
  'Road',
  'Gravel',
  'Mountain',
  'Touring',
  'Hybrid & Casual',
  'E-Bike',
  'Commuting',
];

const COMPONENT_CATEGORIES: BikeComponent['category'][] = [
  'Groupset',
  'Wheels',
  'Tires',
  'Pedals',
  'Bike Computer',
  'Power Meter',
  'Accessories',
];

const GEAR_CATEGORIES: GearCategory[] = [
  'Bike Rack',
  'Helmet',
  'Shoes',
  'Lights',
  'Tools & Pump',
  'Trainer',
  'Bags & Storage',
  'Computer & Sensors',
  'Other',
];

export function GaragePanel() {
  const {
    state,
    currentUserProfile,
    addBike,
    updateBike,
    removeBike,
    updateBikeComponents,
    addGearItem,
    updateGearItem,
    removeGearItem,
    updateDefaultPrivacy,
  } = useApp();

  const myBikes = state.bikes.filter((b) => b.ownerId === state.currentUserId);
  const myGear = (state.gearItems ?? []).filter((g) => g.ownerId === state.currentUserId);
  const myActivities = state.rideActivities.filter((a) => a.ownerId === state.currentUserId);

  const [bikeModalOpen, setBikeModalOpen] = useState(false);
  const [editingBikeId, setEditingBikeId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [componentsBikeId, setComponentsBikeId] = useState<string | null>(null);

  // Bike form fields
  const [manufacturer, setManufacturer] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState('2024');
  const [type, setType] = useState<CyclingDiscipline>('Road');
  const [nickname, setNickname] = useState('');
  const [photoUrl, setPhotoUrl] = useState<string>(MEDIA_ASSETS.enduranceBike);
  const [visibility, setVisibility] = useState<Visibility>('public');
  const [purchaseDate, setPurchaseDate] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Component form fields
  const [compCategory, setCompCategory] = useState<BikeComponent['category']>('Tires');
  const [compBrand, setCompBrand] = useState('');
  const [compModel, setCompModel] = useState('');

  // Gear modal & form fields
  const [gearModalOpen, setGearModalOpen] = useState(false);
  const [editingGearId, setEditingGearId] = useState<string | null>(null);
  const [confirmDeleteGearId, setConfirmDeleteGearId] = useState<string | null>(null);
  const [gearCategory, setGearCategory] = useState<GearCategory>('Bike Rack');
  const [gearBrand, setGearBrand] = useState('');
  const [gearModel, setGearModel] = useState('');
  const [gearNotes, setGearNotes] = useState('');
  const [gearPhotoUrl, setGearPhotoUrl] = useState<string>('');
  const [gearVisibility, setGearVisibility] = useState<Visibility>('public');
  const [gearPurchaseDate, setGearPurchaseDate] = useState('');
  const [gearError, setGearError] = useState<string | null>(null);

  // Private service log modal (owner-only)
  const [serviceTarget, setServiceTarget] = useState<{ kind: 'bike' | 'gear'; id: string } | null>(
    null
  );
  const [serviceDate, setServiceDate] = useState(localTodayIso());
  const [serviceNote, setServiceNote] = useState('');

  const openAddGear = () => {
    setEditingGearId(null);
    setGearCategory('Bike Rack');
    setGearBrand('');
    setGearModel('');
    setGearNotes('');
    setGearPhotoUrl('');
    setGearVisibility('public');
    setGearPurchaseDate('');
    setGearError(null);
    setGearModalOpen(true);
  };

  const openEditGear = (item: GearItem) => {
    setEditingGearId(item.id);
    setGearCategory(item.category);
    setGearBrand(item.brand);
    setGearModel(item.model);
    setGearNotes(item.notes ?? '');
    setGearPhotoUrl(item.photoUrl ?? '');
    setGearVisibility(item.visibility);
    setGearPurchaseDate(item.purchaseDate ?? '');
    setGearError(null);
    setGearModalOpen(true);
  };

  const handleSaveGear = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gearBrand.trim() || !gearModel.trim()) {
      return setGearError('Enter both brand and model.');
    }
    const existing = editingGearId ? state.gearItems.find((g) => g.id === editingGearId) : undefined;
    const payload = {
      category: gearCategory,
      brand: gearBrand.trim(),
      model: gearModel.trim(),
      notes: gearNotes.trim() || undefined,
      photoUrl: gearPhotoUrl || undefined,
      visibility: gearVisibility,
      purchaseDate: gearPurchaseDate || undefined,
      serviceLog: existing?.serviceLog,
    };
    if (editingGearId) {
      updateGearItem(editingGearId, payload);
    } else {
      addGearItem(payload);
    }
    setGearModalOpen(false);
  };

  const openAddBike = () => {
    setEditingBikeId(null);
    setManufacturer('');
    setModel('');
    setYear('2025');
    setType('Road');
    setNickname('');
    setPhotoUrl(MEDIA_ASSETS.enduranceBike);
    setVisibility('public');
    setPurchaseDate('');
    setError(null);
    setBikeModalOpen(true);
  };

  const openEditBike = (bike: Bike) => {
    setEditingBikeId(bike.id);
    setManufacturer(bike.manufacturer);
    setModel(bike.model);
    setYear(String(bike.year));
    setType(bike.type);
    setNickname(bike.nickname);
    setPhotoUrl(bike.photoUrl ?? MEDIA_ASSETS.enduranceBike);
    setVisibility(bike.visibility);
    setPurchaseDate(bike.purchaseDate ?? '');
    setError(null);
    setBikeModalOpen(true);
  };

  const handleSaveBike = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manufacturer.trim() || !model.trim()) {
      return setError('Enter both manufacturer and model.');
    }
    const existing = editingBikeId ? state.bikes.find((b) => b.id === editingBikeId) : undefined;
    const payload = {
      manufacturer: manufacturer.trim(),
      model: model.trim(),
      year: Number(year) || 2024,
      type,
      nickname: nickname.trim() || model.trim(),
      photoUrl,
      visibility,
      purchaseDate: purchaseDate || undefined,
      serviceLog: existing?.serviceLog,
      components: existing?.components ?? [],
    };
    if (editingBikeId) {
      updateBike(editingBikeId, payload);
    } else {
      addBike(payload);
    }
    setBikeModalOpen(false);
  };

  const handleLocalPhotoPreview = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setPhotoUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const componentsBike = state.bikes.find((b) => b.id === componentsBikeId);

  const handleAddComponent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!componentsBike || !compBrand.trim() || !compModel.trim()) return;
    const next: BikeComponent[] = [
      ...componentsBike.components,
      {
        id: uid('cmp'),
        category: compCategory,
        brand: compBrand.trim(),
        model: compModel.trim(),
      },
    ];
    updateBikeComponents(componentsBike.id, next);
    setCompBrand('');
    setCompModel('');
  };

  const activeServiceBike =
    serviceTarget?.kind === 'bike'
      ? state.bikes.find((b) => b.id === serviceTarget.id)
      : undefined;
  const activeServiceGear =
    serviceTarget?.kind === 'gear'
      ? (state.gearItems ?? []).find((g) => g.id === serviceTarget.id)
      : undefined;
  const activeServiceTitle = activeServiceBike
    ? `${activeServiceBike.manufacturer} ${activeServiceBike.model}`
    : activeServiceGear
      ? `${activeServiceGear.brand} ${activeServiceGear.model}`
      : 'Service Log';
  const activeServiceEntries: ServiceLogEntry[] =
    activeServiceBike?.serviceLog ?? activeServiceGear?.serviceLog ?? [];

  const handleAddServiceEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!serviceTarget || !serviceNote.trim()) return;
    const entry: ServiceLogEntry = {
      id: uid('svc'),
      date: serviceDate || localTodayIso(),
      note: serviceNote.trim(),
    };
    if (serviceTarget.kind === 'bike' && activeServiceBike) {
      updateBike(activeServiceBike.id, {
        serviceLog: [entry, ...(activeServiceBike.serviceLog ?? [])],
      });
    } else if (serviceTarget.kind === 'gear' && activeServiceGear) {
      updateGearItem(activeServiceGear.id, {
        serviceLog: [entry, ...(activeServiceGear.serviceLog ?? [])],
      });
    }
    setServiceNote('');
  };

  const handleRemoveServiceEntry = (entryId: string) => {
    if (!serviceTarget) return;
    if (serviceTarget.kind === 'bike' && activeServiceBike) {
      updateBike(activeServiceBike.id, {
        serviceLog: (activeServiceBike.serviceLog ?? []).filter((e) => e.id !== entryId),
      });
    } else if (serviceTarget.kind === 'gear' && activeServiceGear) {
      updateGearItem(activeServiceGear.id, {
        serviceLog: (activeServiceGear.serviceLog ?? []).filter((e) => e.id !== entryId),
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#222629]">My Garage</h2>
          <p className="text-sm text-[#5C5852] mt-1">
            Track bikes, components, and mileage. Your bikes also help tailor relevant equipment discussions in your feed.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Garage profile visibility"
            value={currentUserProfile.privacy.garageVisibility}
            onChange={(e) =>
              updateDefaultPrivacy({ garageVisibility: e.target.value as Visibility })
            }
            className={`${SELECT_CLASS} w-auto min-h-[42px] py-2`}
          >
            <option value="public">Garage: Public</option>
            <option value="connections">Garage: Connections</option>
            <option value="private">Garage: Private</option>
          </select>
          <button
            type="button"
            onClick={openAddBike}
            className="min-h-[42px] px-5 py-2 rounded-xl bg-[#1F4E3D] text-white text-sm font-medium hover:bg-[#183D30] inline-flex items-center gap-2 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Add Bike
          </button>
        </div>
      </div>

      {myBikes.length === 0 ? (
        <EmptyState
          icon={<BikeIcon className="w-5 h-5" />}
          title="Your Garage is empty"
          description="Add the bikes you ride to track total mileage and keep component specs handy."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {myBikes.map((bike) => {
            const rides = myActivities.filter((a) => a.bikeId === bike.id);
            const miles = rides.reduce((sum, r) => sum + r.distanceMiles, 0);

            return (
              <article
                key={bike.id}
                className="bg-[#FDFBF7] border border-[#E4DDD0] rounded-2xl overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <SafeImage
                    src={bike.photoUrl}
                    alt={`${bike.manufacturer} ${bike.model}`}
                    className="w-full aspect-[16/10]"
                    fallbackTitle={`${bike.manufacturer} ${bike.model}`}
                  />
                  <div className="p-5 sm:p-6">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs text-[#6A645B]">
                          {bike.year} · {bike.type} · “{bike.nickname}”
                        </p>
                        <h3 className="font-display text-2xl font-semibold text-[#222629] mt-0.5">
                          {bike.manufacturer} {bike.model}
                        </h3>
                      </div>
                      <VisibilityMeta visibility={bike.visibility} />
                    </div>

                    <div className="grid grid-cols-2 gap-4 mt-4 pt-4 border-t border-[#ECE6DA] text-sm">
                      <div>
                        <span className="block text-xs text-[#6A645B]">Logged rides</span>
                        <span className="font-semibold text-[#222629] tabular-nums">
                          {rides.length}
                        </span>
                      </div>
                      <div>
                        <span className="block text-xs text-[#6A645B]">Total distance</span>
                        <span className="font-semibold text-[#222629] tabular-nums">
                          {miles.toFixed(1)} mi
                        </span>
                      </div>
                    </div>

                    {bike.components.length > 0 && (
                      <div className="mt-4 pt-4 border-t border-[#ECE6DA] space-y-1.5">
                        <p className="text-xs font-medium text-[#5C5852]">Components</p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                          {bike.components.map((c) => (
                            <p key={c.id} className="text-[#222629] truncate">
                              <span className="text-[#6A645B]">{c.category}:</span> {c.brand}{' '}
                              {c.model}
                            </p>
                          ))}
                        </div>
                      </div>
                    )}
                    {(bike.purchaseDate || (bike.serviceLog && bike.serviceLog.length > 0)) && (
                      <div className="mt-4 pt-3 border-t border-[#ECE6DA] flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#6A645B]">
                        <span className="inline-flex items-center gap-1">
                          <Lock className="w-3 h-3" aria-hidden="true" />
                          Private:
                        </span>
                        {bike.purchaseDate && (
                          <span>Purchased {formatEventDate(bike.purchaseDate)}</span>
                        )}
                        {bike.serviceLog && bike.serviceLog.length > 0 && (
                          <span>
                            {bike.serviceLog.length} service{' '}
                            {bike.serviceLog.length === 1 ? 'note' : 'notes'}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="px-5 sm:px-6 py-3.5 border-t border-[#ECE6DA] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setComponentsBikeId(bike.id)}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#E8F0EC] text-[#1F4E3D] text-xs font-medium hover:bg-[#D4E2DB] inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Wrench className="w-3.5 h-3.5" aria-hidden="true" />
                      Components
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setServiceDate(localTodayIso());
                        setServiceNote('');
                        setServiceTarget({ kind: 'bike', id: bike.id });
                      }}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#D4CBB9] text-[#4A4742] text-xs font-medium hover:bg-[#EFEAE0] hover:text-[#222629] inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <ClipboardList className="w-3.5 h-3.5" aria-hidden="true" />
                      Service Log
                      {bike.serviceLog && bike.serviceLog.length > 0
                        ? ` (${bike.serviceLog.length})`
                        : ''}
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditBike(bike)}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium text-[#4A4742] hover:bg-[#EFEAE0] hover:text-[#222629]"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(bike.id)}
                      aria-label={`Remove ${bike.manufacturer} ${bike.model}`}
                      className="min-h-[38px] px-2.5 py-1.5 rounded-lg text-[#6A645B] hover:bg-[#FBECEA] hover:text-[#9E3A2F]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Gear & Equipment Section */}
      <section className="pt-6 border-t border-[#E4DDD0] space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h3 className="font-display text-2xl font-semibold text-[#222629]">
              Gear &amp; Equipment
            </h3>
            <p className="text-sm text-[#5C5852] mt-1">
              Keep track of racks, helmets, pumps, lights, tools, and other favorite cycling gear.
            </p>
          </div>
          <button
            type="button"
            onClick={openAddGear}
            className="min-h-[42px] px-5 py-2 rounded-xl border border-[#D4CBB9] bg-white text-[#222629] text-sm font-medium hover:bg-[#EFEAE0] inline-flex items-center gap-2 whitespace-nowrap self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Add Gear
          </button>
        </div>

        {myGear.length === 0 ? (
          <EmptyState
            icon={<Package className="w-5 h-5" />}
            title="No gear added yet"
            description="Record your bike rack, helmet, lights, trainer, or tool kit to keep your full setup organized."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {myGear.map((item) => (
              <article
                key={item.id}
                className="bg-[#FDFBF7] border border-[#E4DDD0] rounded-2xl overflow-hidden flex flex-col justify-between"
              >
                <div>
                  {item.photoUrl && (
                    <SafeImage
                      src={item.photoUrl}
                      alt={`${item.brand} ${item.model}`}
                      className="w-full aspect-[16/10]"
                      fallbackTitle={`${item.brand} ${item.model}`}
                    />
                  )}
                  <div className="p-5 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs text-[#6A645B]">{item.category}</p>
                        <h4 className="font-display text-lg font-semibold text-[#222629] leading-snug mt-0.5">
                          {item.brand} {item.model}
                        </h4>
                      </div>
                      <VisibilityMeta visibility={item.visibility} />
                    </div>
                    {item.notes && (
                      <p className="text-xs text-[#4A4742] leading-relaxed">{item.notes}</p>
                    )}
                    {(item.purchaseDate || (item.serviceLog && item.serviceLog.length > 0)) && (
                      <div className="pt-2 border-t border-[#ECE6DA] flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#6A645B]">
                        <span className="inline-flex items-center gap-1">
                          <Lock className="w-3 h-3" aria-hidden="true" />
                          Private
                        </span>
                        {item.purchaseDate && (
                          <span>Purchased {formatEventDate(item.purchaseDate)}</span>
                        )}
                        {item.serviceLog && item.serviceLog.length > 0 && (
                          <span>
                            {item.serviceLog.length} service{' '}
                            {item.serviceLog.length === 1 ? 'note' : 'notes'}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="px-5 py-3 border-t border-[#ECE6DA] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setServiceDate(localTodayIso());
                      setServiceNote('');
                      setServiceTarget({ kind: 'gear', id: item.id });
                    }}
                    className="min-h-[36px] px-2.5 py-1 rounded-lg border border-[#D4CBB9] text-[11px] font-medium text-[#4A4742] hover:bg-[#EFEAE0] hover:text-[#222629] inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <ClipboardList className="w-3.5 h-3.5" aria-hidden="true" />
                    Service Log
                    {item.serviceLog && item.serviceLog.length > 0
                      ? ` (${item.serviceLog.length})`
                      : ''}
                  </button>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditGear(item)}
                      className="min-h-[36px] px-3 py-1 rounded-lg text-xs font-medium text-[#4A4742] hover:bg-[#EFEAE0] hover:text-[#222629]"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteGearId(item.id)}
                      aria-label={`Remove ${item.brand} ${item.model}`}
                      className="min-h-[36px] px-2.5 py-1 rounded-lg text-[#6A645B] hover:bg-[#FBECEA] hover:text-[#9E3A2F]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Add / Edit Bike Modal */}
      <Modal
        open={bikeModalOpen}
        onClose={() => setBikeModalOpen(false)}
        title={editingBikeId ? 'Edit Bike' : 'Add a Bike'}
        size="md"
      >
        <form onSubmit={handleSaveBike} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={LABEL_CLASS} htmlFor="bk-mfg">
                Manufacturer
              </label>
              <input
                id="bk-mfg"
                type="text"
                value={manufacturer}
                onChange={(e) => setManufacturer(e.target.value)}
                placeholder="Trek, Specialized, Salsa…"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS} htmlFor="bk-model">
                Model
              </label>
              <input
                id="bk-model"
                type="text"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="Domane SL 6"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className={LABEL_CLASS} htmlFor="bk-year">
                Year
              </label>
              <input
                id="bk-year"
                type="number"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS} htmlFor="bk-type">
                Bike type
              </label>
              <select
                id="bk-type"
                value={type}
                onChange={(e) => setType(e.target.value as CyclingDiscipline)}
                className={SELECT_CLASS}
              >
                {BIKE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS} htmlFor="bk-vis">
                Visibility
              </label>
              <select
                id="bk-vis"
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as Visibility)}
                className={SELECT_CLASS}
              >
                <option value="public">Public</option>
                <option value="connections">Connections</option>
                <option value="private">Private</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={LABEL_CLASS} htmlFor="bk-nick">
                Nickname
              </label>
              <input
                id="bk-nick"
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="e.g., Greenway"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS} htmlFor="bk-purchase">
                Purchase date (private, optional)
              </label>
              <input
                id="bk-purchase"
                type="date"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className={LABEL_CLASS}>Photograph</span>
              <label className="text-xs font-medium text-[#1F4E3D] hover:underline cursor-pointer">
                Upload local image
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleLocalPhotoPreview}
                />
              </label>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {DEMO_PHOTO_LIBRARY.slice(0, 6).map((ph) => (
                <button
                  key={ph.id}
                  type="button"
                  onClick={() => setPhotoUrl(ph.url)}
                  className={`rounded-lg overflow-hidden border ${
                    photoUrl === ph.url
                      ? 'border-[#1F4E3D] ring-2 ring-[#1F4E3D]/25'
                      : 'border-[#E4DDD0]'
                  }`}
                >
                  <SafeImage src={ph.url} alt={ph.label} className="w-full aspect-[4/3]" />
                </button>
              ))}
            </div>
          </div>

          {error && (
            <p className="text-sm text-[#9E3A2F]" role="alert">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-3 pt-4 border-t border-[#E4DDD0]">
            <button
              type="button"
              onClick={() => setBikeModalOpen(false)}
              className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-[#4A4742] hover:bg-[#EFEAE0]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-6 py-2 rounded-xl bg-[#1F4E3D] text-white text-sm font-medium hover:bg-[#183D30]"
            >
              {editingBikeId ? 'Save Changes' : 'Add to Garage'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Components Editor Modal */}
      <Modal
        open={Boolean(componentsBike)}
        onClose={() => setComponentsBikeId(null)}
        title={
          componentsBike
            ? `${componentsBike.manufacturer} ${componentsBike.model} Components`
            : 'Components'
        }
        size="md"
      >
        {componentsBike && (
          <div className="space-y-5">
            {componentsBike.components.length === 0 ? (
              <p className="text-sm text-[#6A645B]">No components recorded yet.</p>
            ) : (
              <div className="divide-y divide-[#ECE6DA] border border-[#E4DDD0] rounded-xl px-4">
                {componentsBike.components.map((c) => (
                  <div key={c.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs text-[#6A645B]">{c.category}</p>
                      <p className="text-sm font-medium text-[#222629]">
                        {c.brand} {c.model}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        updateBikeComponents(
                          componentsBike.id,
                          componentsBike.components.filter((x) => x.id !== c.id)
                        )
                      }
                      aria-label={`Remove ${c.brand} ${c.model}`}
                      className="text-[#6A645B] hover:text-[#9E3A2F] p-2"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <form
              onSubmit={handleAddComponent}
              className="pt-4 border-t border-[#E4DDD0] space-y-3"
            >
              <p className="text-sm font-semibold text-[#222629]">Add component</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  aria-label="Component category"
                  value={compCategory}
                  onChange={(e) => setCompCategory(e.target.value as BikeComponent['category'])}
                  className={SELECT_CLASS}
                >
                  {COMPONENT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={compBrand}
                  onChange={(e) => setCompBrand(e.target.value)}
                  placeholder="Brand"
                  aria-label="Component brand"
                  className={INPUT_CLASS}
                />
                <input
                  type="text"
                  value={compModel}
                  onChange={(e) => setCompModel(e.target.value)}
                  placeholder="Model"
                  aria-label="Component model"
                  className={INPUT_CLASS}
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={!compBrand.trim() || !compModel.trim()}
                  className="min-h-[40px] px-5 py-2 rounded-xl bg-[#1F4E3D] text-white text-xs font-medium hover:bg-[#183D30] disabled:opacity-40"
                >
                  Add Component
                </button>
              </div>
            </form>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDeleteId)}
        title="Remove bike from Garage?"
        message="This removes the bike from your Garage. Your historical Ride Log entries remain safe."
        confirmLabel="Remove Bike"
        destructive
        onConfirm={() => {
          if (confirmDeleteId) removeBike(confirmDeleteId);
        }}
        onCancel={() => setConfirmDeleteId(null)}
      />

      {/* Add / Edit Gear Modal */}
      <Modal
        open={gearModalOpen}
        onClose={() => setGearModalOpen(false)}
        title={editingGearId ? 'Edit Gear Item' : 'Add Gear & Equipment'}
        subtitle="Racks, helmets, shoes, lights, tools, trainers, bags, or sensors."
        size="md"
      >
        <form onSubmit={handleSaveGear} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={LABEL_CLASS} htmlFor="gr-cat">
                Category
              </label>
              <select
                id="gr-cat"
                value={gearCategory}
                onChange={(e) => setGearCategory(e.target.value as GearCategory)}
                className={SELECT_CLASS}
              >
                {GEAR_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS} htmlFor="gr-vis">
                Visibility
              </label>
              <select
                id="gr-vis"
                value={gearVisibility}
                onChange={(e) => setGearVisibility(e.target.value as Visibility)}
                className={SELECT_CLASS}
              >
                <option value="public">Public</option>
                <option value="connections">Connections</option>
                <option value="private">Private</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={LABEL_CLASS} htmlFor="gr-brand">
                Brand
              </label>
              <input
                id="gr-brand"
                type="text"
                value={gearBrand}
                onChange={(e) => setGearBrand(e.target.value)}
                placeholder="Kuat, Giro, Silca…"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS} htmlFor="gr-model">
                Model
              </label>
              <input
                id="gr-model"
                type="text"
                value={gearModel}
                onChange={(e) => setGearModel(e.target.value)}
                placeholder="NV 2.0 Hitch Rack"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div>
            <label className={LABEL_CLASS} htmlFor="gr-purchase">
              Purchase date (private, optional)
            </label>
            <input
              id="gr-purchase"
              type="date"
              value={gearPurchaseDate}
              onChange={(e) => setGearPurchaseDate(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label className={LABEL_CLASS} htmlFor="gr-notes">
              Notes (optional)
            </label>
            <textarea
              id="gr-notes"
              rows={2}
              value={gearNotes}
              onChange={(e) => setGearNotes(e.target.value)}
              placeholder="Fit tips, favorite features, or maintenance reminders…"
              className={INPUT_CLASS}
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className={LABEL_CLASS}>Optional demo photo</span>
              {gearPhotoUrl && (
                <button
                  type="button"
                  onClick={() => setGearPhotoUrl('')}
                  className="text-xs font-medium text-[#6A645B] hover:text-[#222629] hover:underline"
                >
                  No photo
                </button>
              )}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {DEMO_PHOTO_LIBRARY.slice(0, 6).map((ph) => (
                <button
                  key={ph.id}
                  type="button"
                  onClick={() => setGearPhotoUrl(ph.url)}
                  className={`rounded-lg overflow-hidden border ${
                    gearPhotoUrl === ph.url
                      ? 'border-[#1F4E3D] ring-2 ring-[#1F4E3D]/25'
                      : 'border-[#E4DDD0]'
                  }`}
                >
                  <SafeImage src={ph.url} alt={ph.label} className="w-full aspect-[4/3]" />
                </button>
              ))}
            </div>
          </div>

          {gearError && (
            <p className="text-sm text-[#9E3A2F]" role="alert">
              {gearError}
            </p>
          )}

          <div className="flex justify-end gap-3 pt-4 border-t border-[#E4DDD0]">
            <button
              type="button"
              onClick={() => setGearModalOpen(false)}
              className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-[#4A4742] hover:bg-[#EFEAE0]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-6 py-2 rounded-xl bg-[#1F4E3D] text-white text-sm font-medium hover:bg-[#183D30]"
            >
              {editingGearId ? 'Save Changes' : 'Add Gear'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Private Service Log Modal (Owner-only for Bikes & Gear) */}
      <Modal
        open={Boolean(serviceTarget && (activeServiceBike || activeServiceGear))}
        onClose={() => setServiceTarget(null)}
        title={`${activeServiceTitle} — Service Log`}
        subtitle="Private — only visible to you. Never displayed on your public profile."
        size="md"
      >
        <div className="space-y-5">
          <div className="flex items-center gap-2 text-xs text-[#5C5852] bg-[#F3EFE6] border border-[#E4DDD0] rounded-xl px-3.5 py-2.5">
            <Lock className="w-3.5 h-3.5 text-[#1F4E3D] shrink-0" aria-hidden="true" />
            <span>Keep tune-ups, tire swaps, chain wax, or inspection reminders here privately.</span>
          </div>

          {activeServiceEntries.length === 0 ? (
            <p className="text-sm text-[#6A645B]">No service notes recorded yet.</p>
          ) : (
            <div className="divide-y divide-[#ECE6DA] border border-[#E4DDD0] rounded-xl px-4">
              {activeServiceEntries.map((entry) => (
                <div key={entry.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#1F4E3D] tabular-nums">
                      {formatEventDate(entry.date)}
                    </p>
                    <p className="text-sm text-[#222629] mt-0.5 leading-relaxed">{entry.note}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveServiceEntry(entry.id)}
                    aria-label="Remove service entry"
                    className="text-[#6A645B] hover:text-[#9E3A2F] p-1.5 shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <form
            onSubmit={handleAddServiceEntry}
            className="pt-4 border-t border-[#E4DDD0] space-y-3"
          >
            <p className="text-sm font-semibold text-[#222629]">Add service note</p>
            <div className="grid grid-cols-1 sm:grid-cols-[160px_1fr] gap-3">
              <input
                type="date"
                value={serviceDate}
                onChange={(e) => setServiceDate(e.target.value)}
                aria-label="Service date"
                className={INPUT_CLASS}
              />
              <input
                type="text"
                value={serviceNote}
                onChange={(e) => setServiceNote(e.target.value)}
                placeholder="e.g., Fresh sealant, new bar tape, brake bleed…"
                aria-label="Service note"
                className={INPUT_CLASS}
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={!serviceNote.trim()}
                className="min-h-[40px] px-5 py-2 rounded-xl bg-[#1F4E3D] text-white text-xs font-medium hover:bg-[#183D30] disabled:opacity-40"
              >
                Save Note
              </button>
            </div>
          </form>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDeleteGearId)}
        title="Remove gear item?"
        message="This removes the item from your Gear & Equipment list."
        confirmLabel="Remove Gear"
        destructive
        onConfirm={() => {
          if (confirmDeleteGearId) removeGearItem(confirmDeleteGearId);
        }}
        onCancel={() => setConfirmDeleteGearId(null)}
      />
    </div>
  );
}
