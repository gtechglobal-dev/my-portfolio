import { Check, Plus, Trash2 } from 'lucide-react';
import SchoolLogos from './SchoolLogos';
import {
  createSchoolArm, MAX_SCHOOL_ARMS, SCHOOL_ARM_LEVELS, toggleArmLogo, type SchoolArm,
} from '../lib/schoolArms';

export default function SchoolArmsEditor({
  arms,
  logos,
  error,
  errors = {},
  busy = false,
  onChange,
}: {
  arms: SchoolArm[];
  logos: string[];
  error?: string;
  errors?: Record<string, string>;
  busy?: boolean;
  onChange: (arms: SchoolArm[]) => void;
}) {
  const atLimit = arms.length >= MAX_SCHOOL_ARMS;

  function updateArm(id: string, patch: Partial<SchoolArm>) {
    onChange(arms.map((arm) => (arm.id === id ? { ...arm, ...patch } : arm)));
  }

  function addArm() {
    if (atLimit) return;
    onChange([...arms, createSchoolArm('', logos)]);
  }

  function removeArm(id: string) {
    onChange(arms.filter((arm) => arm.id !== id));
  }

  return (
    <div className="sm-field sm-field-wide">
      <div className="sm-arms-head">
        <div>
          <span className="sm-field-label">School arms / levels</span>
          <p className="sm-arms-hint">
            Optional. Add each school arm or level with its own name and logo from the logos uploaded above.
          </p>
        </div>
        <button type="button" onClick={addArm} disabled={busy || atLimit} className="sm-btn-outline sm-btn-sm">
          <Plus className="h-4 w-4" /> Add arm
        </button>
      </div>
      {error ? <span className="sm-field-error" role="alert">{error}</span> : null}
      {arms.length > 0 ? (
        <div className="sm-arms-list">
          {arms.map((arm, index) => {
            const armError = errors[arm.id];
            return (
              <section key={arm.id} className="sm-arm-card">
                <div className="sm-arm-card-head">
                  <div className="sm-arm-card-title">
                    {arm.logos.length ? <SchoolLogos logos={arm.logos} size="sm" alt={`${arm.name || 'Arm'} logo`} /> : null}
                    <span>Arm {index + 1}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeArm(arm.id)}
                    disabled={busy}
                    className="sm-btn-ghost sm-btn-sm sm-arm-remove"
                  >
                    <Trash2 className="h-4 w-4" /> Remove
                  </button>
                </div>
                <div className="sm-form-grid">
                  <label className="sm-field">
                    <span className="sm-field-label">Level *</span>
                    <input
                      className={`sm-input${armError ? ' sm-input-invalid' : ''}`}
                      list="sm-arm-level-options"
                      value={arm.level}
                      onChange={(event) => updateArm(arm.id, { level: event.target.value })}
                      placeholder="Nursery, Primary, Secondary..."
                      disabled={busy}
                    />
                  </label>
                  <label className="sm-field">
                    <span className="sm-field-label">Arm name *</span>
                    <input
                      className={`sm-input${armError ? ' sm-input-invalid' : ''}`}
                      value={arm.name}
                      onChange={(event) => updateArm(arm.id, { name: event.target.value })}
                      placeholder="e.g. Bright Steps Nursery"
                      disabled={busy}
                    />
                  </label>
                  <div className="sm-field sm-field-wide">
                    <span className="sm-field-label">Arm logo(s) *</span>
                    {logos.length ? (
                      <>
                        <div className="sm-arm-logo-picker" role="group" aria-label={`Logos for ${arm.name || `arm ${index + 1}`}`}>
                          {logos.map((logo, logoIndex) => {
                            const selected = arm.logos.includes(logo);
                            return (
                              <button
                                key={`${logoIndex}-${logo.slice(-24)}`}
                                type="button"
                                onClick={() => updateArm(arm.id, toggleArmLogo(arm, logo, logos))}
                                disabled={busy}
                                aria-pressed={selected}
                                aria-label={`${selected ? 'Remove' : 'Use'} logo ${logoIndex + 1} for this arm`}
                                title={`${selected ? 'Remove' : 'Use'} logo ${logoIndex + 1}`}
                                className={`sm-arm-logo-option${selected ? ' sm-arm-logo-option-active' : ''}`}
                              >
                                <img src={logo} alt="" />
                                {selected ? <span className="sm-arm-logo-check"><Check /></span> : null}
                              </button>
                            );
                          })}
                        </div>
                        <span className="sm-arms-hint">Click the logos this arm should use. Multiple logos are allowed.</span>
                      </>
                    ) : (
                      <p className="sm-arms-empty">Upload school logos above before choosing an arm logo.</p>
                    )}
                  </div>
                </div>
                {armError ? <span className="sm-field-error" role="alert">{armError}</span> : null}
              </section>
            );
          })}
        </div>
      ) : (
        <p className="sm-arms-empty">No school arms added. This is optional for single-brand schools.</p>
      )}
      <datalist id="sm-arm-level-options">
        {SCHOOL_ARM_LEVELS.map((level) => <option key={level} value={level} />)}
      </datalist>
    </div>
  );
}
