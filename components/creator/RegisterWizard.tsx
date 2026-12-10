'use client';

import { useEffect, useState, useTransition } from 'react';
import { useSearchParams } from 'next/navigation';
import InstagramVerify from '@/components/shared/InstagramVerify';
import type { InstagramSummary } from '@/lib/data/instagram';
import Link from 'next/link';
import { Controller, useForm, type FieldPath } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, ArrowRight, Check, Mail, PartyPopper, Pencil, ShieldCheck, UserCheck } from '@/components/ui/icons';
import Button from '@/components/shared/Button';
import FormField from '@/components/shared/FormField';
import SelectField from '@/components/shared/SelectField';
import PhoneField from '@/components/shared/PhoneField';
import MultiSelect from '@/components/shared/MultiSelect';
import { OptionTileGroup, type Option } from '@/components/shared/OptionTile';
import SocialProfilesField from './SocialProfilesField';
import SampleLinksField from './SampleLinksField';
import { submitApplication } from '@/app/actions/application';
import { Turnstile } from '@/components/shared/Turnstile';
import { emailHasAccount } from '@/app/actions/email-check';
import { EMAIL_TAKEN_MESSAGE } from '@/lib/auth/messages';
import { creatorApplicationSchema, type CreatorApplication, type CreatorApplicationInput } from '@/lib/schemas/creator';
import { AGE_GROUP_OPTIONS, GENDER_OPTIONS, PLATFORM_LABELS, TURNAROUND_OPTIONS } from '@/lib/options';
import { useDraft } from '@/lib/useDraft';
import { useUnsavedChanges } from '@/lib/useUnsavedChanges';
import { toast } from '@/lib/toast';
import { ROUTES } from '@/lib/routes';
import { cx } from '@/lib/utils';
import { rowErrors } from '@/lib/rowErrors';
import type { Category, ContentStyle } from '@/lib/types';
import styles from './RegisterWizard.module.css';

/** Four short steps, then a review of everything before it's sent. */
const STEPS = [
  { key: 'you', label: 'About you', intro: 'How BCN reaches you. Only the team sees these.' },
  { key: 'make', label: 'What you make', intro: 'So we send you briefs that fit: your categories, styles and languages.' },
  { key: 'setup', label: 'Setup and speed', intro: 'What you shoot on, and how quickly you usually deliver.' },
  { key: 'work', label: 'Your work', intro: 'Where people can find you. Instagram is required; samples help us decide faster.' },
  { key: 'review', label: 'Review', intro: 'Check everything once. You can’t change it while it’s in review.' },
] as const;

/** Which fields each step checks before moving on. */
const STEP_FIELDS: FieldPath<CreatorApplicationInput>[][] = [
  ['fullName', 'email', 'phone', 'city', 'gender', 'ageGroup', 'referredBy'],
  ['categoryIds', 'contentStyles', 'languages'],
  ['equipment', 'turnaround'],
  ['socialProfiles', 'sampleLinks'],
  [],
];

const REVIEW_STEP = STEPS.length - 1;

export default function RegisterWizard({
  categories,
  contentStyles,
  languageOptions,
  equipmentOptions,
  instagram,
}: {
  categories: Category[];
  contentStyles: ContentStyle[];
  languageOptions: Option[];
  equipmentOptions: Option[];
  /** "Verify with Instagram": whether it's switched on, and the account
   *  this browser already verified for the application. */
  instagram: { enabled: boolean; verified: InstagramSummary | null };
}) {
  const instagramResult = useSearchParams().get('instagram') ?? undefined;
  const [step, setStep] = useState(0);
  const [submitError, setSubmitError] = useState('');
  const [needsCode, setNeedsCode] = useState(false);
  const [code, setCode] = useState('');
  const [captcha, setCaptcha] = useState('');
  const [submitted, setSubmitted] = useState<{ name: string; email: string } | null>(null);
  const [restored, setRestored] = useState(false);
  const [isPending, startTransition] = useTransition();

  const {
    register,
    control,
    handleSubmit,
    trigger,
    getValues,
    reset,
    watch,
    setValue,
    setError,
    formState: { errors, isDirty },
  } = useForm<CreatorApplicationInput, unknown, CreatorApplication>({
    resolver: zodResolver(creatorApplicationSchema),
    // Checked when a field is left, then live, so an error clears as soon
    // as it's fixed.
    mode: 'onTouched',
    defaultValues: {
      fullName: '',
      city: '',
      phone: '',
      email: '',
      gender: undefined,
      ageGroup: undefined,
      referredBy: '',
      categoryIds: [],
      contentStyles: [],
      languages: [],
      equipment: [],
      turnaround: undefined,
      socialProfiles: [{ platform: 'instagram', handle: '', followerCount: null }],
      sampleLinks: [],
    },
  });

  // Kept on this device as it's typed, so a reload or a dropped connection
  // doesn't lose it. Cleared once the application is in.
  const values = watch();
  const clearDraft = useDraft<{ values: CreatorApplicationInput; step: number }>(
    'creator-application',
    { values, step },
    (saved) => {
      if (!saved?.values) return;
      reset(saved.values, { keepDefaultValues: true });
      setStep(Math.min(Math.max(saved.step ?? 0, 0), REVIEW_STEP));
      setRestored(true);
    },
    !submitted
  );
  useUnsavedChanges(isDirty && !submitted);

  // A verified Instagram fills in the handle and followers, so the creator
  // doesn't type numbers BCN already has.
  useEffect(() => {
    const v = instagram.verified;
    if (!v) return;
    const profiles = getValues('socialProfiles') ?? [];
    const rest = profiles.filter((p) => p.platform !== 'instagram');
    setValue('socialProfiles', [{ platform: 'instagram', handle: v.username, followerCount: v.followers }, ...rest], { shouldDirty: true });
    // Coming back from Instagram: land on the step they left from.
    if (instagramResult) setStep(3);
    // Runs when the verified account changes, not on every render.
  }, [instagram.verified]);

  const goTo = (next: number) => {
    setSubmitError('');
    setStep(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Asked of the database as the email is left, so a taken address is
  // caught here and not after the whole form is sent.
  const checkEmail = async (): Promise<boolean> => {
    const email = getValues('email').trim();
    if (!email || !(await trigger('email'))) return true;
    try {
      const { taken } = await emailHasAccount(email);
      if (taken) {
        setError('email', { type: 'taken', message: EMAIL_TAKEN_MESSAGE }, { shouldFocus: true });
        return false;
      }
    } catch {
      // Offline or a hiccup: the send checks again on the server.
    }
    return true;
  };

  const goNext = async () => {
    const valid = await trigger(STEP_FIELDS[step], { shouldFocus: true });
    if (!valid) {
      toast.warning('A few answers need a look', 'They’re marked in red.');
      return;
    }
    if (STEP_FIELDS[step].includes('email') && !(await checkEmail())) return;
    goTo(step + 1);
  };

  const send = (application: CreatorApplication) => {
    setSubmitError('');
    startTransition(async () => {
      let result;
      try {
        result = await submitApplication(application, needsCode ? code : '', captcha);
      } catch {
        setSubmitError('We couldn’t reach the server. Check your connection and press Send again; your answers are still here.');
        toast.failed();
        return;
      }
      if (result.needsCode) {
        // The email is not proven yet: show the code field with the server's message.
        setNeedsCode(true);
        setCode('');
        setSubmitError(result.message);
        return;
      }
      if (!result.ok) {
        setSubmitError(result.message);
        toast.error('Your application wasn’t sent', result.message);
        return;
      }
      clearDraft();
      setSubmitted({ name: application.fullName.split(' ')[0], email: application.email });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  };

  const categoryOptions: Option[] = categories.map((c) => ({ value: c.id, label: c.label }));
  const styleOptions: Option[] = contentStyles.map((s) => ({ value: s.slug, label: s.label }));

  const socialErrors = rowErrors<{ handle?: { message?: string }; followerCount?: { message?: string } }>(
    errors.socialProfiles,
    (entry) => entry.handle?.message ?? entry.followerCount?.message
  );
  const sampleErrors = rowErrors<{ message?: string }>(errors.sampleLinks, (entry) => entry.message);

  if (submitted) return <Submitted name={submitted.name} email={submitted.email} />;

  const current = STEPS[step];
  const emailField = register('email');
  const isReview = step === REVIEW_STEP;

  return (
    <form
      className={styles.wizard}
      // No "are you sure": the review step is the check, and the button says what it does.
      onSubmit={handleSubmit(
        (application) => send(application),
        (formErrors) => {
          // Something on an earlier step is wrong: go back to it.
          const firstBad = STEP_FIELDS.findIndex((fields) => fields.some((f) => f.split('.')[0] in formErrors));
          if (firstBad >= 0) goTo(firstBad);
          toast.warning('A few answers need a look', 'They’re marked in red.');
        }
      )}
      noValidate
    >
      <div className={styles.progress}>
        <p className={styles.progressText}>
          Step {step + 1} of {STEPS.length} <span aria-hidden="true">·</span> <strong>{current.label}</strong>
        </p>
        <ol className={styles.bar} aria-label="Application steps">
          {STEPS.map((s, i) => (
            <li
              key={s.key}
              className={cx(styles.barStep, i < step && styles.barDone, i === step && styles.barNow)}
              aria-current={i === step ? 'step' : undefined}
            >
              <span className={styles.srOnly}>
                {s.label}
                {i < step ? ', done' : ''}
              </span>
            </li>
          ))}
        </ol>
      </div>

      {restored && (
        <p className={styles.restored} role="status">
          We kept your answers from last time.
          <button
            type="button"
            className={styles.restoredReset}
            onClick={() => {
              clearDraft();
              reset();
              goTo(0);
              setRestored(false);
            }}
          >
            Start again
          </button>
        </p>
      )}

      <section className={styles.panel} aria-labelledby="step-title">
        <header className={styles.stepHead}>
          <h2 id="step-title" className={styles.stepTitle}>
            {current.label}
          </h2>
          <p className={styles.stepIntro}>{current.intro}</p>
        </header>

        <div className={styles.fields}>
          {step === 0 && (
            <>
              <FormField label="Full name" autoComplete="name" error={errors.fullName?.message} {...register('fullName')} />
              <div className={styles.duo}>
                <FormField
                  label="Email"
                  type="email"
                  autoComplete="email"
                  error={errors.email?.message}
                  {...emailField}
                  onBlur={(e) => {
                    void emailField.onBlur(e);
                    void checkEmail();
                  }}
                />
                <Controller
                  control={control}
                  name="phone"
                  render={({ field }) => (
                    <PhoneField
                      label="Phone (WhatsApp)"
                      value={field.value ?? ''}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      error={errors.phone?.message}
                    />
                  )}
                />
              </div>
              <FormField label="City" autoComplete="address-level2" error={errors.city?.message} {...register('city')} />
              <div className={styles.duo}>
                <SelectField
                  label="Gender"
                  placeholder="Choose one"
                  options={GENDER_OPTIONS}
                  error={errors.gender?.message}
                  {...register('gender', { setValueAs: (v) => v || undefined })}
                />
                <SelectField
                  label="Age group"
                  placeholder="Choose one"
                  options={AGE_GROUP_OPTIONS}
                  error={errors.ageGroup?.message}
                  {...register('ageGroup', { setValueAs: (v) => v || undefined })}
                />
              </div>
              <FormField label="Who told you about us? (optional)" error={errors.referredBy?.message} {...register('referredBy')} />
              <p className={styles.fieldHint}>A creator’s name, or where you saw us: Instagram, a friend, a search.</p>
            </>
          )}

          {step === 1 && (
            <>
              <Controller
                control={control}
                name="categoryIds"
                render={({ field }) => (
                  <MultiSelect
                    label="Categories"
                    placeholder="Choose your categories"
                    hint="What your content is about. The first one you pick is your main category."
                    options={categoryOptions}
                    value={field.value}
                    onChange={field.onChange}
                    error={errors.categoryIds?.message}
                  />
                )}
              />
              <Controller
                control={control}
                name="contentStyles"
                render={({ field }) => (
                  <MultiSelect
                    label="Content styles"
                    placeholder="Choose the styles you shoot"
                    options={styleOptions}
                    value={field.value}
                    onChange={field.onChange}
                    error={errors.contentStyles?.message}
                  />
                )}
              />
              <Controller
                control={control}
                name="languages"
                render={({ field }) => (
                  <MultiSelect
                    label="Languages you shoot in"
                    placeholder="Choose languages"
                    hint="Not listed? Type it in the search box to add it."
                    options={languageOptions}
                    value={field.value}
                    onChange={field.onChange}
                    allowOther="Add language"
                    error={errors.languages?.message}
                  />
                )}
              />
            </>
          )}

          {step === 2 && (
            <>
              <Controller
                control={control}
                name="equipment"
                render={({ field }) => (
                  <MultiSelect
                    label="What you shoot on"
                    placeholder="Choose your equipment"
                    options={equipmentOptions}
                    value={field.value}
                    onChange={field.onChange}
                    error={errors.equipment?.message}
                  />
                )}
              />
              <fieldset className={styles.group}>
                <legend className={styles.groupLabel}>How fast you usually deliver a video</legend>
                <Controller
                  control={control}
                  name="turnaround"
                  render={({ field }) => (
                    <OptionTileGroup
                      label="How fast you usually deliver a video"
                      options={TURNAROUND_OPTIONS.map((o) => ({ ...o }))}
                      value={field.value ?? ''}
                      multiple={false}
                      onChange={field.onChange}
                    />
                  )}
                />
                {errors.turnaround && <p className={styles.error}>{errors.turnaround.message}</p>}
              </fieldset>
            </>
          )}

          {step === 3 && (
            <>
              <InstagramVerify from="apply" enabled={instagram.enabled} verified={instagram.verified} result={instagramResult} />
              <fieldset className={styles.group}>
                <legend className={styles.groupLabel}>Your profiles</legend>
                <Controller
                  control={control}
                  name="socialProfiles"
                  render={({ field }) => <SocialProfilesField value={field.value} onChange={field.onChange} errors={socialErrors} />}
                />
                {typeof errors.socialProfiles?.message === 'string' && <p className={styles.error}>{errors.socialProfiles.message}</p>}
              </fieldset>

              <fieldset className={styles.group}>
                <legend className={styles.groupLabel}>Sample work (optional)</legend>
                <p className={styles.fieldHint}>Up to three links to videos you’ve made. Instagram reels are perfect.</p>
                <Controller
                  control={control}
                  name="sampleLinks"
                  render={({ field }) => <SampleLinksField value={field.value ?? []} onChange={field.onChange} errors={sampleErrors} />}
                />
              </fieldset>
            </>
          )}

          {isReview && (
            <Review
              values={getValues()}
              categories={categories}
              contentStyles={contentStyles}
              languageOptions={languageOptions}
              equipmentOptions={equipmentOptions}
              onEdit={goTo}
            />
          )}
        </div>

        {isReview && !needsCode && <Turnstile onToken={setCaptcha} />}

        {isReview && needsCode && (
          <FormField
            label="6-digit code from your email"
            id="apply-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={7}
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
        )}

        {submitError && (
          <p className={styles.submitError} role="alert">
            {submitError}
          </p>
        )}

        {isReview && (
          <p className={styles.consent}>
            By sending, you agree to our <Link href={ROUTES.terms}>Terms</Link> and <Link href={ROUTES.privacy}>Privacy policy</Link>.
          </p>
        )}

        <div className={styles.footer}>
          {step > 0 ? (
            <Button variant="ghost" onClick={() => goTo(step - 1)}>
              <ArrowLeft size={16} aria-hidden="true" /> Back
            </Button>
          ) : (
            <span />
          )}
          {isReview ? (
            <Button type="submit" variant="primary" disabled={isPending}>
              {isPending ? 'Sending' : needsCode ? 'Verify and send application' : 'Email me a code'}
            </Button>
          ) : (
            <Button variant="primary" onClick={goNext}>
              {step === REVIEW_STEP - 1 ? 'Review' : 'Next'} <ArrowRight size={16} aria-hidden="true" />
            </Button>
          )}
        </div>
      </section>
    </form>
  );
}

/** Everything they entered, a card per step, each with Edit. */
function Review({
  values,
  categories,
  contentStyles,
  languageOptions,
  equipmentOptions,
  onEdit,
}: {
  values: CreatorApplicationInput;
  categories: Category[];
  contentStyles: ContentStyle[];
  languageOptions: Option[];
  equipmentOptions: Option[];
  onEdit: (step: number) => void;
}) {
  const label = (list: readonly { value: string; label: string }[], v: string) => list.find((o) => o.value === v)?.label ?? v;
  const join = (items: string[]) => (items.length ? items.join(', ') : 'None');
  const socials = (values.socialProfiles ?? []).filter((p) => p.handle?.trim());
  const samples = (values.sampleLinks ?? []).filter(Boolean).length;

  const sections: { step: number; title: string; rows: [string, string, boolean?][] }[] = [
    {
      step: 0,
      title: 'About you',
      rows: [
        ['Name', values.fullName],
        ['Email', values.email],
        ['Phone', values.phone],
        ['City', values.city],
        ['Gender', label(GENDER_OPTIONS, values.gender ?? '')],
        ['Age group', label(AGE_GROUP_OPTIONS, values.ageGroup ?? '')],
        ...(values.referredBy?.trim() ? ([['Told by', values.referredBy]] as [string, string][]) : []),
      ],
    },
    {
      step: 1,
      title: 'What you make',
      rows: [
        ['Categories', join((values.categoryIds ?? []).map((id) => categories.find((c) => c.id === id)?.label ?? id))],
        ['Styles', join(values.contentStyles.map((s) => contentStyles.find((c) => c.slug === s)?.label ?? s))],
        ['Languages', join(values.languages.map((l) => label(languageOptions, l))), true],
      ],
    },
    {
      step: 2,
      title: 'Setup and speed',
      rows: [
        ['Shoots on', join(values.equipment.map((e) => label(equipmentOptions, e)))],
        ['Delivers in', label(TURNAROUND_OPTIONS, values.turnaround ?? '')],
      ],
    },
    {
      step: 3,
      title: 'Your work',
      rows: [
        ...socials.map(
          (p) =>
            [
              PLATFORM_LABELS[p.platform],
              `@${p.handle.replace(/^@/, '')}${p.followerCount ? ` · ${p.followerCount.toLocaleString('en-IN')} followers` : ''}`,
            ] as [string, string]
        ),
        ['Samples', samples ? `${samples} link${samples === 1 ? '' : 's'}` : 'None'],
      ],
    },
  ];

  return (
    <div className={styles.review}>
      {sections.map((section) => (
        <div key={section.title} className={styles.reviewCard}>
          <div className={styles.reviewHead}>
            <h3 className={styles.reviewTitle}>{section.title}</h3>
            <button type="button" className={styles.reviewEdit} onClick={() => onEdit(section.step)}>
              <Pencil size={14} aria-hidden="true" /> Edit
            </button>
          </div>
          <dl className={styles.reviewRows}>
            {section.rows.map(([k, v, script]) => (
              <div key={k} className={styles.reviewRow}>
                <dt>{k}</dt>
                <dd className={script ? styles.script : undefined}>{v || 'Not given'}</dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </div>
  );
}

/** After sending: what happens next, in order. */
function Submitted({ name, email }: { name: string; email: string }) {
  const next = [
    { icon: UserCheck, title: 'A person at BCN reviews it', text: 'Usually within 48 hours. We look at your profiles and samples.' },
    { icon: Mail, title: 'You get an email with the result', text: `At ${email}. Check spam if it hasn’t arrived in two days.` },
    { icon: ShieldCheck, title: 'If you’re in, you set a password', text: 'Then accept the creator agreement, and your portal opens with open briefs.' },
  ];
  return (
    <div className={styles.done} role="status">
      <span className={styles.doneIcon} aria-hidden="true">
        <PartyPopper size={26} />
      </span>
      <h2 className={styles.doneTitle}>Application sent, {name}.</h2>
      <p className={styles.doneText}>That’s a wrap on your part. Here’s what happens now.</p>
      <ol className={styles.timeline}>
        {next.map((item, i) => (
          <li key={item.title} className={styles.timelineItem}>
            <span className={styles.timelineIcon} aria-hidden="true">
              {i === 0 ? <Check size={16} /> : <item.icon size={16} />}
            </span>
            <div>
              <p className={styles.timelineTitle}>{item.title}</p>
              <p className={styles.timelineText}>{item.text}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className={styles.doneActions}>
        <Button href={ROUTES.home} variant="secondary">
          Back to the site
        </Button>
      </div>
    </div>
  );
}
