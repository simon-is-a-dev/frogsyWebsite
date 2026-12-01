"use client";

import { useRef, useState, useEffect, type FormEvent, type RefObject } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '../supabaseClient';
import Link from 'next/link';
import { DISEASES } from '../constants/diseases';
import PatientProfileFields from '../components/PatientProfileFields';
import { getAgeFromDateOfBirth, getGenderIdentityValue } from '../utils/patientProfile';

interface SignupFieldsProps {
  mainDiagnosis: string;
  onMainDiagnosisChange: (diagnosis: string) => void;
  dateOfBirth: string;
  onDateOfBirthChange: (value: string) => void;
  genderIdentity: string;
  onGenderIdentityChange: (value: string) => void;
  genderDescription: string;
  onGenderDescriptionChange: (value: string) => void;
  allergies: string;
  onAllergiesChange: (value: string) => void;
  disabled: boolean;
}

function SignupFields({
  mainDiagnosis,
  onMainDiagnosisChange,
  dateOfBirth,
  onDateOfBirthChange,
  genderIdentity,
  onGenderIdentityChange,
  genderDescription,
  onGenderDescriptionChange,
  allergies,
  onAllergiesChange,
  disabled,
}: SignupFieldsProps) {
  return (
    <>
      <div className="form-group" style={{ marginTop: '1rem' }}>
        <label className="form-label" htmlFor="mainDiagnosis" style={{ marginBottom: '0.5rem', display: 'block' }}>Primary diagnosis (optional)</label>
        <select
          id="mainDiagnosis"
          value={mainDiagnosis}
          onChange={(e) => onMainDiagnosisChange(e.target.value)}
          disabled={disabled}
          style={{
            width: '100%',
            padding: '10px',
            borderRadius: 'var(--radius-sm)',
            border: '1px solid var(--color-border)',
            fontFamily: 'inherit',
            fontSize: 'var(--text-md)',
            background: 'var(--color-bg)'
          }}
        >
          <option value="">Not sure / skip for now</option>
          {DISEASES.map(d => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>
      </div>

      <PatientProfileFields
        dateOfBirth={dateOfBirth}
        onDateOfBirthChange={onDateOfBirthChange}
        genderIdentity={genderIdentity}
        onGenderIdentityChange={onGenderIdentityChange}
        genderDescription={genderDescription}
        onGenderDescriptionChange={onGenderDescriptionChange}
        allergies={allergies}
        onAllergiesChange={onAllergiesChange}
        disabled={disabled}
      />
      <div style={{ marginTop: "0.5rem", fontSize: "var(--text-xs)" }}>
        <p className="text-muted" style={{ marginTop: '0.5rem', fontSize: 'var(--text-xs)' }}>
          You can add diagnoses and medications in Care &amp; Treatment after creating your account.
        </p>
      </div>
    </>
  );
}

function LoginHeading({
  isForgotPassword,
  isSignUp,
}: {
  isForgotPassword: boolean;
  isSignUp: boolean;
}) {
  return (
    <>
      <h2 className="text-center mb-lg">
        {isForgotPassword ? 'Recover Password' : (isSignUp ? 'Join the Pond' : 'Welcome Back')}
      </h2>
      <div style={{ textAlign: 'center', marginBottom: '1.5rem', fontSize: 'var(--text-3xl)' }}>
        {isForgotPassword ? '🔑' : (isSignUp ? '🌱' : '🐸')}
      </div>
    </>
  );
}

function LoginMessages({ error, success }: { error: string | null; success: string | null }) {
  return (
    <>
      {error && (
        <div className="error-message mb-md" style={{
          backgroundColor: '#fee2e2',
          color: '#991b1b',
          padding: '1rem',
          borderRadius: '4px',
          border: '2px solid #f87171',
          fontSize: 'var(--text-sm)'
        }}>
          {error}
        </div>
      )}
      {success && (
        <div className="success-message mb-md" style={{
          backgroundColor: '#dcfce7',
          color: '#166534',
          padding: '1rem',
          borderRadius: '4px',
          border: '2px solid #4ade80',
          fontSize: 'var(--text-sm)'
        }}>
          {success}
        </div>
      )}
    </>
  );
}

function LoginSubmitButton({
  isLoading,
  isForgotPassword,
  isSignUp,
}: {
  isLoading: boolean;
  isForgotPassword: boolean;
  isSignUp: boolean;
}) {
  const label = isLoading
    ? 'Processing...'
    : isForgotPassword
      ? 'Send Reset Link'
      : isSignUp
        ? 'Create Account'
        : 'Login';

  return (
    <button type="submit" className="btn-primary" disabled={isLoading} style={{ width: '100%', marginTop: '1.5rem', padding: '1rem' }}>
      {label}
    </button>
  );
}

function LoginFooter({
  isForgotPassword,
  isSignUp,
  success,
  isLoading,
  onForgotPassword,
  onToggleMode,
}: {
  isForgotPassword: boolean;
  isSignUp: boolean;
  success: string | null;
  isLoading: boolean;
  onForgotPassword: () => void;
  onToggleMode: () => void;
}) {
  return (
    <div className="text-center" style={{
      marginTop: '2rem',
      display: 'flex',
      flexDirection: 'column',
      gap: '1.5rem',
      alignItems: 'center',
      width: '100%'
    }}>
      {!isForgotPassword && !success && (
        <button
          type="button"
          onClick={onForgotPassword}
          style={{
            background: 'none',
            border: 'none',
            color: '#111',
            cursor: 'pointer',
            textDecoration: 'underline',
            fontSize: 'var(--text-xs)',
            padding: '10px',
            lineHeight: '1.5',
            width: '100%'
          }}
        >
          Forgot your password?
        </button>
      )}
      <button
        className="btn-link"
        onClick={onToggleMode}
        disabled={isLoading}
        style={{
          background: 'none',
          border: 'none',
          color: '#111',
          cursor: 'pointer',
          fontSize: 'var(--text-xs)',
          opacity: 0.9,
          width: '100%',
          lineHeight: '1.6',
          whiteSpace: 'normal',
          padding: '5px'
        }}
      >
        {isForgotPassword
          ? 'Back to Login'
          : (isSignUp ? 'Already have an account? Login' : "Don't have an account? Sign Up")}
      </button>
    </div>
  );
}

interface LoginFormProps extends Omit<SignupFieldsProps, "disabled"> {
  emailRef: RefObject<HTMLInputElement>;
  passwordRef: RefObject<HTMLInputElement>;
  isForgotPassword: boolean;
  isSignUp: boolean;
  error: string | null;
  success: string | null;
  isLoading: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onForgotPassword: () => void;
  onToggleMode: () => void;
}

function LoginForm({
  emailRef,
  passwordRef,
  isForgotPassword,
  isSignUp,
  error,
  success,
  isLoading,
  mainDiagnosis,
  onMainDiagnosisChange,
  dateOfBirth,
  onDateOfBirthChange,
  genderIdentity,
  onGenderIdentityChange,
  genderDescription,
  onGenderDescriptionChange,
  allergies,
  onAllergiesChange,
  onSubmit,
  onForgotPassword,
  onToggleMode,
}: LoginFormProps) {
  return (
    <div className="login-container">
      <div className="card">
        <LoginHeading isForgotPassword={isForgotPassword} isSignUp={isSignUp} />
        <LoginMessages error={error} success={success} />

        {!success && (
          <form className="login-form" onSubmit={onSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="email" style={{ marginBottom: '0.5rem', display: 'block' }}>Email</label>
              <input
                id="email"
                type="email"
                placeholder="name@example.com"
                ref={emailRef}
                disabled={isLoading}
              />
            </div>

            {!isForgotPassword && (
              <div className="form-group" style={{ marginTop: '1rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                  <label className="form-label" htmlFor="password">Password</label>
                </div>
                <input
                  id="password"
                  type="password"
                  placeholder="Enter your password"
                  ref={passwordRef}
                  disabled={isLoading}
                />
              </div>
            )}

            {isSignUp && (
              <SignupFields
                mainDiagnosis={mainDiagnosis}
                onMainDiagnosisChange={onMainDiagnosisChange}
                dateOfBirth={dateOfBirth}
                onDateOfBirthChange={onDateOfBirthChange}
                genderIdentity={genderIdentity}
                onGenderIdentityChange={onGenderIdentityChange}
                genderDescription={genderDescription}
                onGenderDescriptionChange={onGenderDescriptionChange}
                allergies={allergies}
                onAllergiesChange={onAllergiesChange}
                disabled={isLoading}
              />
            )}

            <LoginSubmitButton
              isLoading={isLoading}
              isForgotPassword={isForgotPassword}
              isSignUp={isSignUp}
            />
          </form>
        )}

        <LoginFooter
          isForgotPassword={isForgotPassword}
          isSignUp={isSignUp}
          success={success}
          isLoading={isLoading}
          onForgotPassword={onForgotPassword}
          onToggleMode={onToggleMode}
        />
      </div>
    </div>
  );
}

export default function LoginPage() {
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSignUp, setIsSignUp] = useState(false);
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [genderIdentity, setGenderIdentity] = useState("");
  const [genderDescription, setGenderDescription] = useState("");
  const [mainDiagnosis, setMainDiagnosis] = useState("");
  const [allergies, setAllergies] = useState("");
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  // Check for existing session
  useEffect(() => {
    let active = true;
    const checkSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!active) return;
      if (session) {
        router.push('/main');
      } else {
        setIsLoading(false);
      }
    };

    void checkSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session && active) {
        router.push('/main');
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [router]);

  const handleResetPassword = async () => {
    const email = emailRef.current?.value;
    if (!email) {
      setError('Please enter your email address to reset password');
      return;
    }

    setError(null);
    setSuccess(null);
    setIsLoading(true);

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/update-password`,
      });
      if (error) throw error;
      setSuccess('Check your email for the password reset link.');
    } catch (err: any) {
      setError(err.message || 'Failed to send reset email');
    } finally {
      setIsLoading(false);
    }
  };

  const handleAuth = async () => {
    const email = emailRef.current?.value;
    const password = passwordRef.current?.value;

    if (!email || !password) {
      setError('Please enter both email and password');
      return;
    }

    if (isSignUp) {
      if (getAgeFromDateOfBirth(dateOfBirth) === null) {
        setError('Please enter a valid date of birth that is not in the future.');
        return;
      }
      if (!genderIdentity || (genderIdentity === 'self_describe' && !genderDescription.trim())) {
        setError('Please select or describe your gender identity.');
        return;
      }
    }

    setError(null);
    setSuccess(null);
    setIsLoading(true);

    try {
      if (isSignUp) {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              date_of_birth: dateOfBirth,
              gender_identity: getGenderIdentityValue(genderIdentity, genderDescription),
              main_diagnosis: mainDiagnosis || null,
              allergies: allergies.trim(),
              diagnosis_initialized: false,
            }
          }
        });
        if (error) {
          // Handle "User already registered" specifically
          if (error.message.includes('already registered') || error.status === 400) {
            throw new Error('This email is already registered. Please log in instead.');
          }
          throw error;
        }
        setSuccess('Sign up successful! Please check your email for verification.');
        setIsLoading(false);
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
        // Redirect handled by onAuthStateChange
      }
    } catch (err: any) {
      setIsLoading(false);
      setError(err.message || 'Authentication failed');
    }
  };

  if (isLoading && !success && !error) {
    return (
      <div className="page-wrapper">
        <div className="text-center" style={{ color: '#F5FAF5', textShadow: '2px 2px 0 rgba(0,0,0,0.2)' }}>
          Loading frogs...
        </div>
      </div>
    );
  }

  return (
    <div className="page-wrapper">
      <LoginForm
        emailRef={emailRef}
        passwordRef={passwordRef}
        isForgotPassword={isForgotPassword}
        isSignUp={isSignUp}
        error={error}
        success={success}
        isLoading={isLoading}
        mainDiagnosis={mainDiagnosis}
        onMainDiagnosisChange={setMainDiagnosis}
        dateOfBirth={dateOfBirth}
        onDateOfBirthChange={setDateOfBirth}
        genderIdentity={genderIdentity}
        onGenderIdentityChange={setGenderIdentity}
        genderDescription={genderDescription}
        onGenderDescriptionChange={setGenderDescription}
        allergies={allergies}
        onAllergiesChange={setAllergies}
        onSubmit={(event) => {
          event.preventDefault();
          if (isForgotPassword) handleResetPassword();
          else handleAuth();
        }}
        onForgotPassword={() => {
          setIsForgotPassword(true);
          setError(null);
          setSuccess(null);
        }}
        onToggleMode={() => {
          if (isForgotPassword) {
            setIsForgotPassword(false);
          } else {
            setIsSignUp(!isSignUp);
          }
          setError(null);
          setSuccess(null);
        }}
      />
    </div>
  );
}