import React, { useState } from 'react';
import { ArrowRight, Facebook, Globe, Instagram, Plus, X } from 'lucide-react';
import type { ChannelInput, ResearchModule, ResearchStartRequest } from '../types';

interface Props {
  onStart: (req: ResearchStartRequest) => void;
  isSubmitting: boolean;
}

const MODULE_OPTIONS: { id: ResearchModule; label: string }[] = [
  { id: 'competitors', label: 'Competitor comparison' },
  { id: 'pricing_payments', label: 'Pricing & online payments' },
  { id: 'time_machine', label: 'Recent competitor changes' },
  { id: 'marketing_ads', label: 'Social media & ad ideas' },
  { id: 'website_ux', label: 'Website & Google fixes' },
  { id: 'trends', label: 'Local market trends' },
];

const QUICK_EXAMPLES = [
  {
    name: 'Kaffa Roastery',
    website: 'https://kaffaroastery.fi',
    location: 'Helsinki, Finland',
    instagram: '@kaffaroastery',
    facebook: 'kaffaroastery',
  },
  {
    name: 'Loyly Helsinki',
    website: 'https://www.loylyhelsinki.fi',
    location: 'Helsinki, Finland',
    instagram: '@loylyhelsinki',
    facebook: 'loylyhelsinki',
  },
  {
    name: 'Salon Klipsi',
    website: 'https://www.salonklipsi.fi',
    location: 'Helsinki, Finland',
    instagram: '@salonklipsi',
    facebook: 'salonklipsi',
  },
  {
    name: 'CREEM',
    website: 'https://creem.io',
    location: 'Europe / Global',
    instagram: '',
    facebook: '',
  },
];

export const StartScreen: React.FC<Props> = ({ onStart, isSubmitting }) => {
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [savedWatch] = useState(() => {
    try { return window.localStorage.getItem('northstar:last-watch'); } catch { return null; }
  });
  const [example, setExample] = useState<(typeof QUICK_EXAMPLES)[number] | null>(null);
  const [businessName, setBusinessName] = useState('');
  const [location, setLocation] = useState('');
  const [instagram, setInstagram] = useState('');
  const [facebook, setFacebook] = useState('');
  const [extraChannels, setExtraChannels] = useState<ChannelInput[]>([]);
  const [addingChannel, setAddingChannel] = useState(false);
  const [newChannelType, setNewChannelType] = useState('tiktok');
  const [newChannelValue, setNewChannelValue] = useState('');
  const [selectedModules, setSelectedModules] = useState<ResearchModule[]>([
    'competitors',
    'pricing_payments',
    'time_machine',
    'marketing_ads',
    'website_ux',
    'trends',
  ]);

  const toggleModule = (mod: ResearchModule) => {
    setSelectedModules((prev) =>
      prev.includes(mod) ? (prev.length > 1 ? prev.filter((m) => m !== mod) : prev) : [...prev, mod]
    );
  };

  const addExtraChannel = () => {
    const val = newChannelValue.trim();
    if (!val) return;
    const labelMap: Record<string, string> = {
      tiktok: 'TikTok',
      linkedin: 'LinkedIn',
      google_maps: 'Google Maps',
      competitor: 'Competitor URL',
    };
    setExtraChannels((prev) => [
      ...prev,
      { type: newChannelType, label: labelMap[newChannelType] || 'Channel', value: val },
    ]);
    setNewChannelValue('');
    setAddingChannel(false);
  };

  const applyExample = (ex: (typeof QUICK_EXAMPLES)[number]) => {
    setExample(ex);
    setWebsiteUrl(ex.website);
    setBusinessName(ex.name);
    setLocation(ex.location);
    setInstagram(ex.instagram);
    setFacebook(ex.facebook);
  };

  const changeWebsite = (value: string) => {
    setWebsiteUrl(value);
    if (example && value.trim() !== example.website) {
      if (businessName === example.name) setBusinessName('');
      if (location === example.location) setLocation('');
      if (instagram === example.instagram) setInstagram('');
      if (facebook === example.facebook) setFacebook('');
      setExample(null);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || !websiteUrl.trim()) return;

    const channels: ChannelInput[] = [];
    if (instagram.trim()) channels.push({ type: 'instagram', label: 'Instagram', value: instagram.trim() });
    if (facebook.trim()) channels.push({ type: 'facebook', label: 'Facebook', value: facebook.trim() });

    const competitorUrls: string[] = [];
    for (const ch of extraChannels) {
      if (ch.type === 'competitor') {
        competitorUrls.push(ch.value);
      } else {
        channels.push(ch);
      }
    }

    onStart({
      business_name: businessName.trim() || undefined,
      website_url: websiteUrl.trim(),
      location: location.trim() || undefined,
      channels,
      competitor_urls: competitorUrls,
      modules: selectedModules,
    });
  };

  return (
    <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-5xl flex-col justify-center px-6 py-12">
      <form onSubmit={handleSubmit} className="space-y-8">
        <div className="space-y-3 text-center">
          <h1 className="text-[clamp(2.5rem,4.8vw,3.75rem)] font-extrabold leading-[1.04] tracking-[-0.03em] text-ink">
            Find your next opportunity to win customers
          </h1>
          <p className="mx-auto max-w-2xl text-base text-muted">
            Enter your website to compare nearby competitors and get your first recommendation free.
          </p>
          {savedWatch && <a href={'/?watch=' + encodeURIComponent(savedWatch)} className="inline-block text-sm font-semibold text-accent underline">Open my saved competitor watch</a>}
        </div>

        {/* Main input bar */}
        <div className="mx-auto max-w-3xl">
          <label htmlFor="business-website" className="mb-2 block text-base font-semibold text-ink">Your business website</label>
          <div className="flex flex-col gap-2 rounded-2xl border border-hairline bg-surface p-2 shadow-sm sm:flex-row sm:items-center">
            <input
              type="text"
              id="business-website"
              inputMode="url"
              autoCapitalize="none"
              autoComplete="url"
              spellCheck={false}
              required
              value={websiteUrl}
              onChange={(e) => changeWebsite(e.target.value)}
              placeholder="yourbusiness.com"
              className="w-full flex-1 rounded-xl bg-transparent px-4 py-3 text-base text-ink placeholder:text-muted/60 focus:outline-accent"
            />
            <button
              type="submit"
              disabled={isSubmitting || !websiteUrl.trim()}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-accent px-6 py-3 text-base font-semibold text-white transition-[background-color,transform] duration-150 ease-out hover:bg-accentHover active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span>{isSubmitting ? 'Starting your report…' : 'Get my report'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm text-muted">
            <span>Try an example</span>
            {QUICK_EXAMPLES.map((ex) => (
              <button
                key={ex.name}
                type="button"
                onClick={() => applyExample(ex)}
                className="font-medium text-ink underline decoration-hairline underline-offset-4 transition-colors duration-150 hover:text-accent hover:decoration-accent"
              >
                {ex.name}
              </button>
            ))}
          </div>
        </div>

        <details className="mx-auto max-w-3xl rounded-xl border border-hairline bg-surface">
          <summary className="cursor-pointer rounded-xl px-4 py-3 text-sm font-semibold text-ink focus-visible:outline-accent">
            Business details and report options <span className="font-normal text-muted">(optional)</span>
          </summary>
          <div className="space-y-5 border-t border-hairline p-4">
            <section aria-label="Business links" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-hairline bg-surface p-4">
                <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-ink">
                  <Globe className="h-4 w-4 text-accent" />
                  <span>Your business</span>
                </div>
                <div className="space-y-2">
                  <input
                    type="text"
                    aria-label="Business name"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="Business name (optional)"
                    className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink placeholder:text-muted/60 focus:border-accent focus:outline-none"
                  />
                  <input
                    type="text"
                    aria-label="City or area"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="City or area (optional)"
                    className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink placeholder:text-muted/60 focus:border-accent focus:outline-none"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-hairline bg-surface p-4">
                <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-ink">
                  <Instagram className="h-4 w-4 text-accent" />
                  <span>Instagram</span>
                </div>
                <input
                  type="text"
                  aria-label="Instagram profile"
                  value={instagram}
                  onChange={(e) => setInstagram(e.target.value)}
                  placeholder="@handle or profile link"
                  className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink placeholder:text-muted/60 focus:border-accent focus:outline-none"
                />
                <p className="mt-2 text-sm text-muted">Helps us spot post and reel ideas that work locally</p>
              </div>

              <div className="rounded-xl border border-hairline bg-surface p-4">
                <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-ink">
                  <Facebook className="h-4 w-4 text-accent" />
                  <span>Facebook</span>
                </div>
                <input
                  type="text"
                  aria-label="Facebook page"
                  value={facebook}
                  onChange={(e) => setFacebook(e.target.value)}
                  placeholder="Page name or link"
                  className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink placeholder:text-muted/60 focus:border-accent focus:outline-none"
                />
                <p className="mt-2 text-sm text-muted">Helps us review local offers and promotions</p>
              </div>

              {!addingChannel ? (
                <button
                  type="button"
                  onClick={() => setAddingChannel(true)}
                  className="flex min-h-[136px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-hairline bg-surface/60 p-4 text-center text-sm font-semibold text-muted transition-[border-color,color] duration-150 hover:border-accent hover:text-accent"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-full border border-current">
                    <Plus className="h-5 w-5" />
                  </span>
                  <span>Add TikTok, Maps or a competitor</span>
                </button>
              ) : (
                <div className="rounded-xl border border-accent bg-surface p-4">
                  <div className="mb-2 flex items-center justify-between text-sm font-semibold text-ink">
                    <span>Add another link</span>
                    <button
                      type="button"
                      onClick={() => setAddingChannel(false)}
                      className="text-muted hover:text-ink"
                      aria-label="Cancel add link"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <select
                    aria-label="Type of link"
                    value={newChannelType}
                    onChange={(e) => setNewChannelType(e.target.value)}
                    className="mb-2 w-full rounded-lg border border-hairline bg-canvas px-2.5 py-1.5 text-sm text-ink focus:border-accent focus:outline-none"
                  >
                    <option value="tiktok">TikTok</option>
                    <option value="linkedin">LinkedIn</option>
                    <option value="google_maps">Google Maps</option>
                    <option value="competitor">Competitor website</option>
                  </select>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      aria-label="Website link or handle"
                      value={newChannelValue}
                      onChange={(e) => setNewChannelValue(e.target.value)}
                      placeholder="Website link or @handle"
                      className="w-full rounded-lg border border-hairline bg-canvas px-2.5 py-1.5 text-sm text-ink focus:border-accent focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={addExtraChannel}
                      className="rounded-lg bg-ink px-3 py-1.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-ink/90"
                    >
                      Add
                    </button>
                  </div>
                </div>
              )}
            </section>

            {extraChannels.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                {extraChannels.map((ch, idx) => (
                  <span
                    key={`${ch.type}-${idx}`}
                    className="inline-flex items-center gap-2 rounded-lg border border-hairline bg-surface px-3 py-1.5 text-sm text-ink"
                  >
                    <span className="font-semibold">{ch.label}:</span>
                    <span className="break-all text-muted">{ch.value}</span>
                    <button
                      type="button"
                      onClick={() => setExtraChannels((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-muted hover:text-ink"
                      aria-label={`Remove ${ch.value}`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="border-t border-hairline pt-6">
              <p className="mb-3 text-center text-sm font-medium text-muted">
                What should we check for your business?
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {MODULE_OPTIONS.map((mod) => {
                  const active = selectedModules.includes(mod.id);
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      role="switch"
                      aria-checked={active}
                      onClick={() => toggleModule(mod.id)}
                      className={`rounded-full border px-4 py-2 text-sm font-medium transition-[background-color,border-color,color] duration-150 ${
                        active
                          ? 'border-ink bg-ink text-white'
                          : 'border-hairline bg-surface text-muted hover:border-ink/40 hover:text-ink'
                      }`}
                    >
                      {mod.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </details>
      </form>
    </main>
  );
};
