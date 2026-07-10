import React, { useState } from "react";
import {
  Mail,
  Lock,
  User,
  Building,
  ShieldAlert,
  RefreshCw,
} from "lucide-react";
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
  sendEmailVerification,
  signOut,
} from "firebase/auth";
import { doc, setDoc, getDoc, updateDoc } from "firebase/firestore";
import { auth, db } from "../firebase";
import { UserRole, UserProfile } from "../types";

interface LoginViewProps {
  onLoginSuccess: (userProfile: any) => void;
  addNotification: (
    message: string,
    type: "success" | "info" | "warning" | "error",
  ) => void;
  onEnterSandboxMode?: (role: UserRole, customProfile?: any) => void;
}

export function LoginView({
  onLoginSuccess,
  addNotification,
  onEnterSandboxMode,
}: LoginViewProps) {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [department, setDepartment] = useState("");
  const [role, setRole] = useState<UserRole>("Writer");
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Verification State
  const [verificationNeeded, setVerificationNeeded] = useState(false);
  const [unverifiedEmail, setUnverifiedEmail] = useState("");
  const [unverifiedPassword, setUnverifiedPassword] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);

  const handleGoogleLogin = async () => {
    setLoading(true);
    setAuthError(null);
    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      const user = result.user;

      // Ensure profile exists in Firestore
      const userDocRef = doc(db, "users", user.uid);
      let profile;
      try {
        const userDoc = await getDoc(userDocRef);
        if (!userDoc.exists()) {
          profile = {
            uid: user.uid,
            name: user.displayName || user.email?.split("@")[0] || "Staff Writer",
            email: user.email || "",
            department: "Editorial Desk",
            role: "Writer" as UserRole,
            createdAt: new Date().toISOString(),
          };
          await setDoc(userDocRef, profile);
        } else {
          profile = userDoc.data();
        }
      } catch (dbErr: any) {
        console.warn("Failed to fetch/save user profile from/to Firestore (offline fallback active):", dbErr.message || dbErr);
        profile = {
          uid: user.uid,
          name: user.displayName || user.email?.split("@")[0] || "Staff Writer",
          email: user.email || "",
          department: "Editorial Desk",
          role: (user.email === "ramkich4u@gmail.com" ? "Admin" : "Writer") as UserRole,
          createdAt: new Date().toISOString(),
        };
      }

      onLoginSuccess(profile);
      addNotification("Logged in with Google successfully!", "success");
    } catch (err: any) {
      if (err.code !== "auth/operation-not-allowed") {
        console.error(err);
      } else {
        console.warn(err);
      }
      if (err.code === "auth/popup-blocked") {
        addNotification(
          "Sign-in popup blocked by the browser. Please allow popups for this site.",
          "error",
        );
      } else if (err.code === "auth/operation-not-allowed") {
        setAuthError(
          "Google Sign-In is not enabled in your Firebase Console. Under Authentication -> Sign-in method, click Google to enable it.",
        );
        addNotification(
          "Google provider is disabled in Firebase Console.",
          "error",
        );
        if (onEnterSandboxMode) {
          addNotification("Bypassing to Local Sandbox mode...", "info");
          onEnterSandboxMode("Admin");
        }
      } else if (err.code === "auth/too-many-requests") {
        addNotification("Access blocked due to too many failed attempts. Please try again later.", "error");
      } else {
        addNotification(err.message || "Google Sign-In failed.", "error");
      }
    } finally {
      setLoading(false);
    }
  };
  const handleResendVerification = async () => {
    if (resendCooldown > 0) return;
    setLoading(true);
    try {
      const userCredential = await signInWithEmailAndPassword(auth, unverifiedEmail, unverifiedPassword);
      await sendEmailVerification(userCredential.user);
      await signOut(auth);
      addNotification("Verification email sent successfully.", "success");
      setResendCooldown(60);
      const timer = setInterval(() => {
        setResendCooldown((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } catch (err: any) {
      console.error(err);
      alert(
        `Failed to send verification email.\nCode: ${err?.code || "unknown"}\nMessage: ${err?.message || "unknown error"}\n\nThis usually means email verification templates aren't fully configured/enabled in the Firebase Console under Authentication -> Templates, or you are testing with a local or non-whitelisted environment.`
      );
      if (err.code === "auth/too-many-requests") {
        addNotification("Access blocked due to too many failed attempts. Please try again later.", "error");
      } else {
        addNotification(`Failed to resend verification email: ${err?.message || err}`, "error");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRefreshVerification = async () => {
    setLoading(true);
    try {
      const userCredential = await signInWithEmailAndPassword(auth, unverifiedEmail, unverifiedPassword);
      const user = userCredential.user;
      const bypassVerification = localStorage.getItem('bypass_email_verification') === 'true';
      if (user.emailVerified || bypassVerification) {
        setVerificationNeeded(false);
        const fallbackProfile = {
          uid: user.uid,
          name: user.email?.split("@")[0] || "Writer",
          email: user.email || "",
          department: "Editorial Desk",
          role: (user.email === "ramkich4u@gmail.com" ? "Admin" : "Writer") as UserRole,
          createdAt: new Date().toISOString(),
          emailVerified: true,
        };
        onLoginSuccess(fallbackProfile);
        const userDocRef = doc(db, "users", user.uid);
        getDoc(userDocRef).then((userDoc) => {
          if (!userDoc.exists()) {
            setDoc(userDocRef, fallbackProfile).catch((e) => console.warn(e));
          } else if (userDoc.data().emailVerified !== true) {
            updateDoc(userDocRef, { emailVerified: true }).catch((e) => console.warn(e));
          }
        }).catch((e) => console.warn(e));
        addNotification(
          bypassVerification
            ? "Bypassed verification! Login successful."
            : "Email verified! Login successful.",
          "success",
        );
      } else {
        await signOut(auth);
        addNotification("Your email address is still not verified.", "warning");
      }
    } catch (err: any) {
      console.error(err);
      if (err.code === "auth/too-many-requests") {
        addNotification("Access blocked due to too many failed attempts. Please try again later.", "error");
      } else {
        addNotification("Failed to refresh verification status.", "error");
      }
    } finally {
      setLoading(false);
    }
  };
const handleSubmit = async (e: React.FormEvent) => {
  e.preventDefault();
  if (!email || !password) {
    addNotification("Please enter email and password.", "warning");
    return;
  }

  setLoading(true);
  try {
    if (isRegister) {
      if (!name || !department) {
        addNotification("All fields are required for registration.", "warning");
        setLoading(false);
        return;
      }

      // Register new account
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        email,
        password,
      );
      const user = userCredential.user;

      try {
        localStorage.setItem(`pending_profile_${user.uid}`, JSON.stringify({
          name: name.trim(),
          department: department.trim(),
          role: role
        }));
      } catch (storageErr: any) {
        console.warn("Could not save pending profile to localStorage:", storageErr);
      }

      // Determine initial Firestore role (must be 'Writer' for non-admins to satisfy security rules)
      const isSystemAdmin = email.toLowerCase().trim() === 'ramkich4u@gmail.com';
      const initialRole = isSystemAdmin ? 'Admin' : 'Writer';

      // Create the user profile in Firestore immediately while signed in!
      const initialProfile = {
        uid: user.uid,
        name: name.trim(),
        email: email.toLowerCase().trim(),
        department: department.trim() + (role !== 'Writer' && !isSystemAdmin ? ` (Requested: ${role})` : ''),
        role: initialRole,
        createdAt: new Date().toISOString()
      };

      try {
        await setDoc(doc(db, 'users', user.uid), initialProfile);
        console.log("Firestore profile created successfully during registration.");
      } catch (firestoreErr: any) {
        console.error("Failed to create Firestore profile during registration:", firestoreErr);
      }

      try {
        await sendEmailVerification(user);
        addNotification(
          "Verification email has been sent to your email address. Please verify your email before logging in.",
          "success",
        );
      } catch (emailErr: any) {
        console.error("Failed to send verification email:", emailErr);
        alert(
          `Verification email failed.\nCode: ${emailErr?.code || "unknown"}\nMessage: ${emailErr?.message || "unknown error"}\n\nThis usually means email verification templates aren't fully configured/enabled in the Firebase Console under Authentication -> Templates, or you are testing with a local or non-whitelisted environment.`
        );
        if (emailErr.code === "auth/too-many-requests") {
          addNotification(
            "Account created, but verification email was blocked due to too many requests. Please try logging in to resend the verification email later.",
            "warning"
          );
        } else {
          addNotification(
            `Account created, but we couldn't send the verification email. Code: ${emailErr.code || "unknown"}. Please log in to resend it.`,
            "warning"
          );
        }
      }
      await signOut(auth);

      setIsRegister(false);
      setPassword("");
    } else {
      // Check if user is manually added in Sandbox/local memory with password "user@123"
      const localUsersStr = localStorage.getItem('sandbox_users');
      if (localUsersStr) {
        try {
          const localUsers = JSON.parse(localUsersStr) as UserProfile[];
          const foundUser = localUsers.find(u => u.email.toLowerCase() === email.toLowerCase().trim());
          if (foundUser && password === 'user@123') {
            localStorage.setItem('storybank_sandbox_mode', 'true');
            localStorage.setItem('sandbox_current_user', JSON.stringify(foundUser));
            onLoginSuccess(foundUser);
            if (onEnterSandboxMode) {
              onEnterSandboxMode(foundUser.role, foundUser);
            }
            addNotification(`Logged in successfully as ${foundUser.name} (Local Sandbox Mode)!`, "success");
            setLoading(false);
            return;
          }
        } catch (e) {
          console.error("Error checking sandbox users", e);
        }
      }

      // Sign In
      const userCredential = await signInWithEmailAndPassword(
        auth,
        email,
        password,
      );
      const user = userCredential.user;

      const bypassVerification = localStorage.getItem('bypass_email_verification') === 'true';
      if (!user.emailVerified && !bypassVerification) {
        await signOut(auth);
        setUnverifiedEmail(email);
        setUnverifiedPassword(password);
        setVerificationNeeded(true);
        return;
      }

      let profileName = email.split("@")[0];
      let profileDept = "Editorial Desk";
      let profileRole = (email === "ramkich4u@gmail.com" ? "Admin" : "Writer") as UserRole;
      try {
        const pending = localStorage.getItem(`pending_profile_${user.uid}`);
        if (pending) {
          const parsed = JSON.parse(pending);
          profileName = parsed.name || profileName;
          profileDept = parsed.department || profileDept;
          profileRole = parsed.role || profileRole;
          localStorage.removeItem(`pending_profile_${user.uid}`);
        }
      } catch { /* ignore */ }

      const isSystemAdmin = email.toLowerCase().trim() === 'ramkich4u@gmail.com';
      const finalRole = isSystemAdmin ? 'Admin' : 'Writer';
      const finalDept = profileDept + (profileRole !== 'Writer' && !isSystemAdmin && !profileDept.includes('Requested') ? ` (Requested: ${profileRole})` : '');

      const fallbackProfile = {
        uid: user.uid,
        name: profileName,
        email: email,
        department: finalDept,
        role: finalRole,
        createdAt: new Date().toISOString(),
        emailVerified: true,
      };

      onLoginSuccess(fallbackProfile);

      // Fetch Firestore profile in background
      const userDocRef = doc(db, "users", user.uid);
      getDoc(userDocRef)
        .then((userDoc) => {
          if (!userDoc.exists()) {
            setDoc(userDocRef, fallbackProfile).catch((e) =>
              console.warn("Offline error suppressed", e.message || e),
            );
          } else {
            // Update to verified if it was false
            if (userDoc.data().emailVerified !== true) {
              updateDoc(userDocRef, { emailVerified: true }).catch((e) =>
                console.warn(e),
              );
            }
            // Update immediately with correct Firestore role & name
            const finalProfile = {
              ...fallbackProfile,
              ...userDoc.data(),
              emailVerified: true
            };
            onLoginSuccess(finalProfile);
          }
        })
        .catch((e) => console.warn("Offline error suppressed", e.message || e));
      addNotification("Login successful!", "success");
    }
  } catch (err: any) {
    const isExpectedAuthError = [
      "auth/email-already-in-use",
      "auth/wrong-password",
      "auth/invalid-credential",
      "auth/user-not-found",
      "auth/weak-password",
      "auth/operation-not-allowed",
      "auth/too-many-requests",
    ].includes(err.code);

    if (isExpectedAuthError) {
      console.warn("Authentication issue:", err.code, err.message || err);
    } else {
      console.error(err);
    }
    let errMsg = "Authentication failed. Please check your inputs.";
    if (
      err.code === "auth/wrong-password" ||
      err.code === "auth/invalid-credential"
    ) {
      errMsg = "Incorrect email or password.";
    } else if (err.code === "auth/too-many-requests") {
      errMsg = "Access to this account has been temporarily disabled due to many failed login attempts. You can immediately restore it by resetting your password or you can try again later.";
    } else if (err.code === "auth/email-already-in-use") {
      errMsg = "This email is already registered. Please sign in instead.";
    } else if (err.code === "auth/weak-password") {
      errMsg = "Password is too weak. Must be at least 6 characters.";
    } else if (err.code === "auth/operation-not-allowed") {
      errMsg =
        "Email/Password provider is disabled. Under Authentication -> Sign-in method, click Email/Password to enable it.";
      setAuthError(
        "Email/Password provider is disabled. Under Authentication -> Sign-in method, click Email/Password to enable it.",
      );
      if (onEnterSandboxMode) {
        addNotification(
          "Bypassing to Local Sandbox mode with custom profile...",
          "info",
        );
        onEnterSandboxMode(role, {
          name: name || email.split("@")[0] || "Staff Writer",
          email: email,
          department: department || "Editorial Desk",
          role: role,
        });
        return;
      }
    }
    addNotification(errMsg, "error");
  } finally {
    setLoading(false);
  }
};

if (verificationNeeded) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] p-4 relative overflow-hidden">
      {/* Subtle Glow Effects */}
      <div className="absolute top-1/4 left-1/4 h-96 w-96 rounded-full bg-[#2A7DE1]/5 blur-3xl" />
      <div className="absolute bottom-1/4 right-1/4 h-96 w-96 rounded-full bg-[#0F4C81]/5 blur-3xl" />

      <div className="relative w-full max-w-md bg-white border border-slate-200 rounded-[12px] p-8 shadow-xl text-slate-800 space-y-6 z-10 text-center">
        <div className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <Mail className="h-8 w-8 text-amber-600" />
        </div>
        <h2 className="text-xl font-bold text-slate-800">Verify Your Email</h2>
        <p className="text-sm text-slate-600">
          Your email address is not verified. Please check your inbox at{" "}
          <span className="font-semibold text-slate-900">
            {unverifiedEmail}
          </span>{" "}
          and verify your email before logging in.
        </p>

        <div className="space-y-3 pt-4">
          <button
            onClick={handleRefreshVerification}
            disabled={loading}
            className="w-full flex justify-center items-center py-2.5 px-4 border border-transparent rounded-lg shadow-sm text-sm font-semibold text-white bg-[#0F4C81] hover:bg-[#0a3a64] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#0F4C81] transition-all disabled:opacity-50"
          >
            {loading ? (
              <RefreshCw className="animate-spin h-5 w-5" />
            ) : (
              "I've Verified My Email"
            )}
          </button>
          <button
            onClick={handleResendVerification}
            disabled={loading || resendCooldown > 0}
            className="w-full flex justify-center items-center py-2.5 px-4 border border-slate-300 rounded-lg shadow-sm text-sm font-semibold text-slate-700 bg-white hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#0F4C81] transition-all disabled:opacity-50"
          >
            {resendCooldown > 0
              ? `Resend Verification Email (${resendCooldown}s)`
              : "Resend Verification Email"}
          </button>
          
          <button
            onClick={async () => {
              localStorage.setItem('bypass_email_verification', 'true');
              addNotification("Bypassed email verification for this browser session.", "success");
              await handleRefreshVerification();
            }}
            disabled={loading}
            className="w-full flex justify-center items-center py-2.5 px-4 border border-transparent rounded-lg text-sm font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-amber-500 transition-all disabled:opacity-50"
          >
            Bypass Verification (Dev/Testing Mode)
          </button>
          <button
            onClick={() => {
              setVerificationNeeded(false);
              setUnverifiedEmail("");
              setUnverifiedPassword("");
            }}
            className="w-full pt-4 text-sm text-slate-500 hover:text-slate-700 underline underline-offset-2"
          >
            Back to Login
          </button>
        </div>
      </div>
    </div>
  );
}

return (
  <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] p-4 relative overflow-hidden">
    {/* Subtle Glow Effects */}
    <div className="absolute top-1/4 left-1/4 h-96 w-96 rounded-full bg-[#2A7DE1]/5 blur-3xl" />
    <div className="absolute bottom-1/4 right-1/4 h-96 w-96 rounded-full bg-[#0F4C81]/5 blur-3xl" />

    <div className="relative w-full max-w-md bg-white border border-slate-200 rounded-[12px] p-8 shadow-xl text-slate-800 space-y-8 z-10">
      {/* Brand Header */}
      <div className="text-center space-y-2">
        <div className="w-10 h-10 bg-[#0F4C81] rounded-md flex items-center justify-center font-bold text-white text-lg mx-auto shadow-md">
          <div className="w-5 h-6 border-2 border-white flex flex-col gap-0.5 p-0.5">
            <div className="bg-white h-[1px] w-full"></div>
            <div className="bg-white h-[1px] w-full"></div>
          </div>
        </div>
        <h1 className="text-xl font-extrabold tracking-tight text-[#0F4C81] uppercase">
          STORY BANK
        </h1>
        <p className="text-xs text-slate-500">
          Editorial Knowledge Management Repository
        </p>
      </div>

      {authError && (
        <div className="bg-amber-50 border border-amber-200 text-amber-950 rounded-lg p-4 text-xs space-y-2 animate-fade-in shadow-sm">
          <div className="flex items-start gap-2">
            <ShieldAlert className="h-4.5 w-4.5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div className="font-bold text-amber-900">
              Email/Password Provider Disabled
            </div>
          </div>
          <p className="leading-relaxed text-slate-600 pl-6.5">
            Email/Password credential verification is currently disabled in your
            Firebase console. To enable it:
          </p>
          <div className="pl-6.5 font-medium space-y-1.5 text-slate-700">
            <ol className="list-decimal list-inside space-y-1">
              <li>
                Go to the{" "}
                <a
                  href="https://console.firebase.google.com/project/art-edit-story-bank/authentication/providers"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#0F4C81] hover:underline font-bold"
                >
                  Firebase Console
                </a>
                .
              </li>
              <li>
                Click <strong>"Add new provider"</strong> (or go to Sign-in
                method).
              </li>
              <li>
                Select <strong>"Email/Password"</strong>, enable the toggle, and
                click <strong>"Save"</strong>.
              </li>
            </ol>
          </div>
          <div className="pl-6.5 pt-1 text-[#0F4C81] font-bold">
            ⚡ You can also bypass this by signing in with Google below!
          </div>
          {onEnterSandboxMode && (
            <div className="pl-6.5 pt-2 flex flex-col gap-1.5">
              <div className="text-slate-600 text-[11px]">
                Or bypass and launch directly without any setup:
              </div>
              <button
                type="button"
                onClick={() => onEnterSandboxMode("Admin")}
                className="w-full py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-md text-xs transition-colors shadow-sm cursor-pointer"
              >
                Launch Local Offline Sandbox Mode
              </button>
            </div>
          )}
        </div>
      )}

      {/* Standard Form */}
      <form onSubmit={handleSubmit} className="space-y-4">
        {isRegister && (
          <>
            {/* Full Name */}
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">
                Full Name
              </label>
              <div className="relative">
                <input
                  type="text"
                  required
                  placeholder="e.g., Jane Doe"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 focus:outline-none focus:border-[#2A7DE1] focus:ring-2 focus:ring-[#2A7DE1]/20 rounded-lg text-sm text-slate-800"
                />
                <User className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
              </div>
            </div>

            {/* Department */}
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">
                Department
              </label>
              <div className="relative">
                <input
                  type="text"
                  required
                  placeholder="e.g., International Desk"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 focus:outline-none focus:border-[#2A7DE1] focus:ring-2 focus:ring-[#2A7DE1]/20 rounded-lg text-sm text-slate-800"
                />
                <Building className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
              </div>
            </div>

            {/* Desired Role */}
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase text-slate-500 tracking-wider block">
                Role Registration
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as any)}
                className="w-full px-3 py-2.5 bg-white border border-slate-200 text-sm rounded-lg focus:outline-none focus:border-[#2A7DE1] focus:ring-2 focus:ring-[#2A7DE1]/20 text-slate-800"
              >
                <option value="Writer">Staff Writer (Upload / Edit Own)</option>
                <option value="Editor">
                  Desk Editor (View / Download All)
                </option>
                <option value="Admin">
                  Chief Editor (Admin All Privilege)
                </option>
              </select>
            </div>
          </>
        )}

        {/* Email */}
        <div className="space-y-1">
          <label className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">
            Email Address
          </label>
          <div className="relative">
            <input
              type="email"
              required
              placeholder="you@organization.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 focus:outline-none focus:border-[#2A7DE1] focus:ring-2 focus:ring-[#2A7DE1]/20 rounded-lg text-sm text-slate-800"
            />
            <Mail className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
          </div>
        </div>

        {/* Password */}
        <div className="space-y-1">
          <label className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">
            Password
          </label>
          <div className="relative">
            <input
              type="password"
              required
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 focus:outline-none focus:border-[#2A7DE1] focus:ring-2 focus:ring-[#2A7DE1]/20 rounded-lg text-sm text-slate-800"
            />
            <Lock className="absolute left-3 top-3.5 h-4 w-4 text-slate-400" />
          </div>
        </div>

        {/* Submit Button */}
        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 bg-[#0F4C81] hover:bg-[#0F4C81]/90 disabled:bg-slate-300 text-white font-bold rounded-lg text-sm transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer mt-2"
        >
          {loading && <RefreshCw className="h-4 w-4 animate-spin" />}
          {isRegister
            ? "Create Roster Profile"
            : "Authenticate Security Access"}
        </button>
      </form>

      {/* Google Sign In Button */}
      <div className="space-y-4">
        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t border-slate-200" />
          </div>
          <div className="relative flex justify-center text-[10px] uppercase font-bold text-slate-400 bg-white px-3">
            Or Authenticate with Google
          </div>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={handleGoogleLogin}
          className="w-full py-2.5 bg-white border border-slate-200 hover:bg-slate-50 disabled:bg-slate-100 text-slate-700 font-bold rounded-lg text-sm transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer"
        >
          <svg className="h-4.5 w-4.5" viewBox="0 0 24 24">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
            />
          </svg>
          Continue with Google
        </button>
      </div>

      {/* Tab Switcher */}
      <div className="text-center">
        <button
          type="button"
          onClick={() => setIsRegister(!isRegister)}
          className="text-xs text-[#0F4C81] hover:text-[#0F4C81]/80 font-bold cursor-pointer"
        >
          {isRegister
            ? "Already have a profile? Access Login"
            : "Don't have a profile? Register on roster"}
        </button>
      </div>
    </div>
  </div>
);
}
