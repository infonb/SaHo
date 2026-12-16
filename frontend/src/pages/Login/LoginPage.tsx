import { FormEvent, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { loginUser, studentLogin } from "../../api/userApi";
import Button from "../../components/common/Button";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../hooks/useToast";
import { FaEye, FaEyeSlash } from "react-icons/fa";
import "../../styles/LoginPage.css";
import logo from "../../assets/logo.png";

export default function LoginPage() {
  const [role, setRole] = useState<"Admin" | "Student">("Admin");
  const [email, setEmail] = useState("");
  const [studentId, setStudentId] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const auth = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const loadingRef = useRef(false);

  const getErrorMessage = (err: any): string => {
    if (err?.response?.data) {
      const data = err.response.data;
      if (typeof data === "string") return data;
      if (data.error) return data.error;
      if (data.message) return data.message;
    }
    if (err?.response?.status === 400) return "Invalid email or password.";
    if (err?.response?.status === 401) return "Unauthorized. Please login again.";
    if (err?.response?.status === 403) return "Access denied.";
    if (err?.response?.status === 500) return "The server couldn't sign you in right now. Try again in a minute.";
    if (err.message) return err.message;
    return "Unable to sign in.";
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (loadingRef.current) return;
    setError("");

    if (role === "Admin") {
      if (!email.trim() || !password) {
        setError("Please enter both email and password.");
        return;
      }
      setLoading(true);
      loadingRef.current = true;
      try {
        const user = await loginUser(email, password);
        auth.login(user);
        navigate("/dashboard");
      } catch (err: any) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
        loadingRef.current = false;
      }
    } else {
      if (!studentId.trim() || !password) {
        setError("Please enter both Student ID and password.");
        return;
      }
      const id = parseInt(studentId, 10);
      if (isNaN(id)) {
        setError("Student ID must be a number.");
        return;
      }
      setLoading(true);
      loadingRef.current = true;
      try {
        const user = await studentLogin(id, password);
        auth.login(user);
        toast("Student login successful.", "success");
        navigate("/student/dashboard");
      } catch (err: any) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
        loadingRef.current = false;
      }
    }
  };

  const isAdmin = role === "Admin";
  const errorId = error ? "login-error" : undefined;

  return (
    <div className="loginShell">
      <div className="loginCard">
        <div className="loginLeft">
          <div className="loginLeftText">
            <span className="loginLogo">
              <img src={logo} alt="SaHo" />
            </span>
            <h2>SaHo Foundation</h2>
            <p>Supporting students through education, opportunity, and hope.</p>
          </div>
        </div>
        <form className="loginRight" onSubmit={submit} noValidate>
          <div className="loginHead">
            <h1>Sign in</h1>
            <div className="segmentedControl" role="group" aria-label="Sign in as">
              <button
                type="button"
                className={`segOption ${isAdmin ? "active" : ""}`}
                aria-pressed={isAdmin}
                onClick={() => setRole("Admin")}
              >
                Admin
              </button>
              <button
                type="button"
                className={`segOption ${!isAdmin ? "active" : ""}`}
                aria-pressed={!isAdmin}
                onClick={() => setRole("Student")}
              >
                Student
              </button>
            </div>
          </div>
          <div className="field">
            <label htmlFor="login-id">{isAdmin ? "Email" : "Student ID"}</label>
            <input
              id="login-id"
              key={role}
              className="input"
              type={isAdmin ? "email" : "text"}
              inputMode={isAdmin ? "email" : "numeric"}
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              value={isAdmin ? email : studentId}
              onChange={(e) => (isAdmin ? setEmail(e.target.value) : setStudentId(e.target.value))}
              placeholder={isAdmin ? "name@example.com" : "e.g. 270"}
              aria-invalid={error ? true : undefined}
              aria-describedby={errorId}
            />
          </div>
          <div className="field">
            <label htmlFor="login-password">Password</label>
            <div className="passwordField">
              <input
                id="login-password"
                className="input passwordInput"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={error ? true : undefined}
                aria-describedby={[!isAdmin ? "login-password-hint" : "", errorId ?? ""].filter(Boolean).join(" ") || undefined}
              />
              {password && (
                <button
                  type="button"
                  className="passwordToggle"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((prev) => !prev)}
                >
                  {showPassword ? <FaEyeSlash size={18} /> : <FaEye size={18} />}
                </button>
              )}
            </div>
            {!isAdmin ? (
              <p className="passwordHint" id="login-password-hint">
                Password: Date of Birth <strong>(DDMMYYYY)</strong>
              </p>
            ) : null}
          </div>
          {error ? (
            <div className="errorMessage" id="login-error" role="alert">
              {error}
            </div>
          ) : null}
          <Button type="submit" size="lg" loading={loading} className="loginSignInBtn">
            {loading ? "Signing in…" : "Sign in"}
          </Button>
        </form>
      </div>
    </div>
  );
}
