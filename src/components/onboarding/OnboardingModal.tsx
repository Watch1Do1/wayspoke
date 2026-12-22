import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import {
  CyclingDiscipline,
  DropPolicy,
  PaceLabel,
  RideVibe,
} from '../../types/domain';
import { useApp } from '../../store/AppContext';
import { MEDIA_ASSETS } from '../../data/assets';
import { INPUT_CLASS, LABEL_CLASS, Modal, SELECT_CLASS } from '../ui/Primitives';
import { BrandLogo } from '../common/BrandLogo';
import { BRAND_NAME, BRAND_TAGLINE } from '../../config/brand';

const DISCIPLINES: CyclingDiscipline[] = [
  'Road',
  'Gravel',
  'Mountain',
  'Touring',
  'Hybrid & Casual',
  'E-Bike',
  'Commuting',
];

const PACES: PaceLabel[] = [
  'Casual (10–12 mph)',
  'Moderate (13–15 mph)',
  'Brisk (16–18 mph)',
  'Spirited (19+ mph)',
];

const BIKE_PHOTO_BY_TYPE: Partial<Record<CyclingDiscipline, string>> = {
  Road: MEDIA_ASSETS.enduranceBike,
  Gravel: MEDIA_ASSETS.gravelTrail,
  Mountain: MEDIA_ASSETS.mountainRider,
  Touring: MEDIA_ASSETS.santaFeCafe,
};

export function OnboardingModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { currentUserProfile, completeOnboarding, addBike } = useApp();

  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1
  const [generalLocation, setGeneralLocation] = useState(currentUserProfile.generalLocation);
  const [interests, setInterests] = useState<CyclingDiscipline[]>(currentUserProfile.interests);

  // Step 2
  const [distMin, setDistMin] = useState(String(currentUserProfile.preferredDistanceMin));
  const [distMax, setDistMax] = useState(String(currentUserProfile.preferredDistanceMax));
  const [typicalPace, setTypicalPace] = useState<PaceLabel>(currentUserProfile.typicalPace);
  const [rideStyle, setRideStyle] = useState<RideVibe>(currentUserProfile.rideStyle);
  const [dropPreference, setDropPreference] = useState<DropPolicy>(
    currentUserProfile.dropPreference ?? 'No-Drop'
  );

  // Step 3 (optional first bike)
  const [bikeManufacturer, setBikeManufacturer] = useState('');
  const [bikeModel, setBikeModel] = useState('');
  const [bikeType, setBikeType] = useState<CyclingDiscipline>(
    currentUserProfile.interests[0] ?? 'Road'
  );

  useEffect(() => {
    if (open) {
      setStep(1);
      setGeneralLocation(currentUserProfile.generalLocation);
      setInterests(currentUserProfile.interests);
      setDistMin(String(currentUserProfile.preferredDistanceMin));
      setDistMax(String(currentUserProfile.preferredDistanceMax));
      setTypicalPace(currentUserProfile.typicalPace);
      setRideStyle(currentUserProfile.rideStyle);
      setDropPreference(currentUserProfile.dropPreference ?? 'No-Drop');
      setBikeManufacturer('');
      setBikeModel('');
      setBikeType(currentUserProfile.interests[0] ?? 'Road');
    }
  }, [open, currentUserProfile]);

  const toggleInterest = (d: CyclingDiscipline) => {
    setInterests((prev) =>
      prev.includes(d) ? prev.filter((item) => item !== d) : [...prev, d]
    );
  };

  const handleSkipAll = () => {
    completeOnboarding();
    onClose();
  };

  const handleFinish = (skipBike = false) => {
    const parsedMin = Math.max(1, Number(distMin) || currentUserProfile.preferredDistanceMin);
    const parsedMax = Math.max(
      parsedMin,
      Number(distMax) || currentUserProfile.preferredDistanceMax
    );

    if (!skipBike && bikeManufacturer.trim() && bikeModel.trim()) {
      addBike({
        manufacturer: bikeManufacturer.trim(),
        model: bikeModel.trim(),
        year: new Date().getFullYear(),
        type: bikeType,
        nickname: bikeModel.trim(),
        photoUrl: BIKE_PHOTO_BY_TYPE[bikeType] ?? MEDIA_ASSETS.enduranceBike,
        components: [],
        visibility: 'public',
      });
    }

    completeOnboarding({
      generalLocation: generalLocation.trim() || currentUserProfile.generalLocation,
      interests: interests.length > 0 ? interests : ['Road'],
      preferredDistanceMin: parsedMin,
      preferredDistanceMax: parsedMax,
      typicalPace,
      rideStyle,
      dropPreference,
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={handleSkipAll}
      title={`Welcome to ${BRAND_NAME}`}
      subtitle={`Step ${step} of 3 · Takes under a minute, and you can skip anything.`}
      size="md"
    >
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-3 rounded-xl bg-[#222629] px-4 py-3 text-[#F6F3EC]">
          <BrandLogo
            variant="lockup"
            tone="light"
            size="sm"
            showTagline
            tagline={BRAND_TAGLINE}
          />
        </div>

        {/* Clean stepped progress indicator */}
        <div className="flex items-center gap-2" aria-hidden="true">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className={`h-1.5 flex-1 rounded-full transition-colors ${
                n <= step ? 'bg-[#E09F3E]' : 'bg-[#E4DDD0]'
              }`}
            />
          ))}
        </div>

        {step === 1 && (
          <div className="space-y-5">
            <div>
              <label className={LABEL_CLASS} htmlFor="ob-loc">
                General location
              </label>
              <input
                id="ob-loc"
                type="text"
                value={generalLocation}
                onChange={(e) => setGeneralLocation(e.target.value)}
                placeholder="e.g., Boulder, CO"
                className={INPUT_CLASS}
              />
              <p className="text-xs text-[#6A645B] mt-1.5">
                City or neighborhood only—never an exact address.
              </p>
            </div>

            <div>
              <p className={LABEL_CLASS}>What kinds of riding do you enjoy?</p>
              <div className="flex flex-wrap gap-2 mt-1.5">
                {DISCIPLINES.map((d) => {
                  const selected = interests.includes(d);
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => toggleInterest(d)}
                      aria-pressed={selected}
                      className={`min-h-[40px] px-3.5 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                        selected
                          ? 'border-[#1F4E3D] bg-[#E8F0EC] text-[#1F4E3D]'
                          : 'border-[#D4CBB9] bg-white text-[#4A4742] hover:bg-[#EFEAE0]'
                      }`}
                    >
                      {selected && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                      {d}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={LABEL_CLASS} htmlFor="ob-min">
                  Min preferred distance (mi)
                </label>
                <input
                  id="ob-min"
                  type="number"
                  min="1"
                  value={distMin}
                  onChange={(e) => setDistMin(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS} htmlFor="ob-max">
                  Max preferred distance (mi)
                </label>
                <input
                  id="ob-max"
                  type="number"
                  min="1"
                  value={distMax}
                  onChange={(e) => setDistMax(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div>
              <label className={LABEL_CLASS} htmlFor="ob-pace">
                Typical comfortable pace
              </label>
              <select
                id="ob-pace"
                value={typicalPace}
                onChange={(e) => setTypicalPace(e.target.value as PaceLabel)}
                className={SELECT_CLASS}
              >
                {PACES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <p className={LABEL_CLASS}>Ride atmosphere</p>
                <div className="grid grid-cols-2 gap-2">
                  {(['Social', 'Competitive'] as RideVibe[]).map((style) => (
                    <button
                      key={style}
                      type="button"
                      onClick={() => setRideStyle(style)}
                      className={`min-h-[42px] px-3 py-2 rounded-xl border text-sm font-medium transition-colors ${
                        rideStyle === style
                          ? 'border-[#1F4E3D] bg-[#E8F0EC] text-[#1F4E3D]'
                          : 'border-[#D4CBB9] text-[#4A4742] hover:bg-[#EFEAE0]'
                      }`}
                    >
                      {style}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className={LABEL_CLASS}>Group preference</p>
                <div className="grid grid-cols-2 gap-2">
                  {(['No-Drop', 'Drop'] as DropPolicy[]).map((policy) => (
                    <button
                      key={policy}
                      type="button"
                      onClick={() => setDropPreference(policy)}
                      className={`min-h-[42px] px-3 py-2 rounded-xl border text-sm font-medium transition-colors ${
                        dropPreference === policy
                          ? 'border-[#1F4E3D] bg-[#E8F0EC] text-[#1F4E3D]'
                          : 'border-[#D4CBB9] text-[#4A4742] hover:bg-[#EFEAE0]'
                      }`}
                    >
                      {policy}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <p className="text-sm text-[#4A4742] leading-relaxed">
              Optional: add a bike to your Garage to help tailor equipment conversations and link it to future rides.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={LABEL_CLASS} htmlFor="ob-mfg">
                  Manufacturer
                </label>
                <input
                  id="ob-mfg"
                  type="text"
                  value={bikeManufacturer}
                  onChange={(e) => setBikeManufacturer(e.target.value)}
                  placeholder="e.g., Specialized"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS} htmlFor="ob-model">
                  Model
                </label>
                <input
                  id="ob-model"
                  type="text"
                  value={bikeModel}
                  onChange={(e) => setBikeModel(e.target.value)}
                  placeholder="e.g., Roubaix SL8"
                  className={INPUT_CLASS}
                />
              </div>
            </div>
            <div>
              <label className={LABEL_CLASS} htmlFor="ob-btype">
                Bicycle type
              </label>
              <select
                id="ob-btype"
                value={bikeType}
                onChange={(e) => setBikeType(e.target.value as CyclingDiscipline)}
                className={SELECT_CLASS}
              >
                {DISCIPLINES.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* Footer actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#E4DDD0]">
          <div className="flex items-center gap-2">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
                className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#D4CBB9] text-sm font-medium text-[#222629] hover:bg-[#EFEAE0] inline-flex items-center gap-1.5"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                Back
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSkipAll}
                className="min-h-[42px] px-3 py-2 rounded-xl text-sm font-medium text-[#6A645B] hover:bg-[#EFEAE0] hover:text-[#222629]"
              >
                Skip for now
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {step === 3 && (
              <button
                type="button"
                onClick={() => handleFinish(true)}
                className="min-h-[42px] px-4 py-2 rounded-xl text-sm font-medium text-[#5C5852] hover:bg-[#EFEAE0]"
              >
                Skip Bike &amp; Finish
              </button>
            )}
            {step < 3 ? (
              <button
                type="button"
                onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
                className="min-h-[42px] px-5 py-2 rounded-xl bg-[#1F4E3D] text-white text-sm font-medium hover:bg-[#183D30] inline-flex items-center gap-1.5"
              >
                Continue
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleFinish(false)}
                className="min-h-[42px] px-5 py-2 rounded-xl bg-[#1F4E3D] text-white text-sm font-medium hover:bg-[#183D30]"
              >
                Finish Setup
              </button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
