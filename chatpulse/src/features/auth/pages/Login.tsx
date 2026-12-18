import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../AuthContext";
import { Mail, Lock, ArrowRight, ShieldCheck } from "lucide-react";
import { GoogleLogin } from "@react-oauth/google";
import { GOOGLE_CLIENT_ID } from "../../../config/env";

export const Login: React.FC = () => {
  const { login, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setError("Please fill in all credentials.");
      return;
    }
    setError("");
    setIsLoading(true);
    try {
      const success = await login(email, password);
      if (success) {
        navigate("/");
      } else {
        setError("Invalid credentials.");
      }
    } catch (err) {
      setError("An error occurred during authentication.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSuccess = async (credential?: string) => {
    if (!credential) {
      setError("Google did not return a valid credential.");
      return;
    }
    setError("");
    setIsLoading(true);
    try {
      if (await loginWithGoogle(credential)) navigate("/");
      else setError("Unable to sign in with Google.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full h-full min-h-screen bg-[radial-gradient(ellipse_at_top_right,var(--color-primary-container),transparent_60%)] dark:bg-[radial-gradient(ellipse_at_top_right,#1b253b,transparent_65%)] flex items-center justify-center p-4 relative overflow-hidden select-none">
      {/* Decorative ambient blurred blobs */}
      <div
        aria-hidden="true"
        className="absolute top-1/4 left-1/4 w-72 h-72 bg-primary/10 dark:bg-primary/5 rounded-full blur-3xl -z-10"
      />
      <div
        aria-hidden="true"
        className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-tertiary/10 dark:bg-tertiary/5 rounded-full blur-3xl -z-10"
      />

      <div className="w-full max-w-md bg-surface-container-lowest/90 dark:bg-surface-container-low/85 backdrop-blur-md border border-outline-variant/70 rounded-3xl overflow-hidden shadow-2xl flex flex-col p-8 relative">
        {/* Brand Banner */}
        <div className="flex flex-col items-center text-center space-y-2 mb-8">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-primary to-tertiary flex items-center justify-center text-white font-extrabold text-2xl shadow-md shadow-primary/25">
            <span className="font-display">C</span>
          </div>
          <div>
            <h2 className="font-display font-extrabold text-2xl tracking-tight text-on-surface">
              Welcome to ChatPulse
            </h2>
            <p className="text-xs text-on-surface-variant font-medium mt-1">
              Secure communication, elegant social connectivity
            </p>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-5 p-3.5 rounded-xl bg-error-container/50 border border-error-container text-on-error-container text-xs font-medium flex items-center gap-2"
          >
            <ShieldCheck size={16} aria-hidden="true" className="text-error shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Credentials Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-on-surface-variant flex items-center gap-1">
              <Mail size={12} /> Email Address
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. alex@workspace.com"
              className="w-full px-4 py-3 bg-surface-container-low dark:bg-surface-container-lowest border border-outline-variant rounded-xl text-sm focus:outline-hidden focus:border-primary text-on-surface placeholder:text-on-surface-variant/40 transition-colors"
              required
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-on-surface-variant flex items-center gap-1">
                <Lock size={12} /> Account Password
              </label>
              <a
                href="#"
                className="text-[10px] text-primary hover:underline font-semibold"
              >
                Forgot password?
              </a>
            </div>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-4 py-3 bg-surface-container-low dark:bg-surface-container-lowest border border-outline-variant rounded-xl text-sm focus:outline-hidden focus:border-primary text-on-surface placeholder:text-on-surface-variant/40 transition-colors"
              required
            />
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-3.5 px-4 bg-primary text-on-primary font-semibold rounded-xl flex items-center justify-center gap-2 hover:bg-primary-container hover:text-on-primary-container disabled:opacity-50 transition-all duration-200 shadow-md shadow-primary/20 cursor-pointer mt-6 group text-sm"
          >
            {isLoading ? (
              <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin"></div>
            ) : (
              <>
                <span>Sign In Securely</span>
                <ArrowRight
                  size={16}
                  className="group-hover:translate-x-1 transition-transform"
                />
              </>
            )}
          </button>
        </form>

        {GOOGLE_CLIENT_ID && (
          <div className="my-6">
            <div className="flex items-center gap-3 mb-5">
              <div className="h-px flex-1 bg-outline-variant" />
              <span className="text-[10px] font-semibold uppercase tracking-wider text-on-surface-variant">
                Or continue with
              </span>
              <div className="h-px flex-1 bg-outline-variant" />
            </div>
            <div className="flex justify-center">
              <GoogleLogin
                onSuccess={(response) =>
                  void handleGoogleSuccess(response.credential)
                }
                onError={() => setError("Google Sign-In was unsuccessful.")}
                useOneTap={false}
                shape="pill"
                size="large"
                width="360"
              />
            </div>
          </div>
        )}

        {/* Switch Card */}
        <div className="text-center text-xs text-on-surface-variant font-medium">
          New to the hub?{" "}
          <Link
            to="/register"
            className="text-primary font-bold hover:underline"
          >
            Create an Account
          </Link>
        </div>
      </div>
    </div>
  );
};
