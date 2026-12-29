import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import '../styles/Auth.css';

const Auth = () => {
  const [isRegister, setIsRegister] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('mkm_user')) || null;
    } catch {
      return null;
    }
  });
  const [submitting, setSubmitting] = useState(false);

  const switchMode = (registerMode) => {
    setIsRegister(registerMode);
    setFeedback({ type: '', text: '' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback({ type: '', text: '' });

    const endpoint = isRegister
      ? 'http://localhost:5000/api/auth/register'
      : 'http://localhost:5000/api/auth/login';

    const payload = isRegister
      ? { name, email, password }
      : { email, password };

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Authentication failed');
      }

      localStorage.setItem('mkm_user', JSON.stringify(data.user));
      setCurrentUser(data.user);
      setName('');
      setEmail('');
      setPassword('');
      setFeedback({ type: 'success', text: data.message });
    } catch (error) {
      setFeedback({ type: 'error', text: error.message || 'Something went wrong' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('mkm_user');
    setCurrentUser(null);
    setFeedback({ type: '', text: '' });
  };

  return (
    <div className="authPage">
      <div className="authWrapper">
        <div className="authBrandSide">
          <span className="brandBadge">MKM-SHOP MEMBER</span>
          <h2>Elevate Your Everyday Style</h2>
          <p>
            Sign in or create an account to enjoy faster checkout, saved orders, and exclusive seasonal collections.
          </p>
          <ul className="brandPerks">
            <li>Fast & seamless order checkout</li>
            <li>Track your order history anytime</li>
            <li>Priority access to new arrivals</li>
          </ul>
        </div>

        <div className="authFormSide">
          {currentUser ? (
            <div className="loggedInBox">
              <div className="userAvatar">
                {currentUser.name ? currentUser.name.charAt(0).toUpperCase() : 'U'}
              </div>
              <h2>Welcome back, {currentUser.name}</h2>
              <span className="roleTag">{currentUser.role}</span>
              <p className="userEmail">{currentUser.email}</p>

              <div className="loggedInActions">
                <Link to="/products" className="shopLinkBtn">
                  Continue Shopping
                </Link>
                <button type="button" className="logoutBtn" onClick={handleLogout}>
                  Logout
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="authTabs">
                <button
                  type="button"
                  className={!isRegister ? 'tabBtn active' : 'tabBtn'}
                  onClick={() => switchMode(false)}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  className={isRegister ? 'tabBtn active' : 'tabBtn'}
                  onClick={() => switchMode(true)}
                >
                  Create Account
                </button>
              </div>

              <h1>{isRegister ? 'Join MKM-SHOP' : 'Welcome Back'}</h1>
              <p className="authSubtext">
                {isRegister
                  ? 'Fill in your details below to get started.'
                  : 'Enter your credentials to access your account.'}
              </p>

              {feedback.text && (
                <div className={`authAlert ${feedback.type}`}>
                  {feedback.text}
                </div>
              )}

              <form onSubmit={handleSubmit} className="authForm">
                {isRegister && (
                  <div className="formGroup">
                    <label>Full Name</label>
                    <input
                      type="text"
                      placeholder="e.g. Mohammad Kassem"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                  </div>
                )}

                <div className="formGroup">
                  <label>Email Address</label>
                  <input
                    type="email"
                    placeholder="name@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>

                <div className="formGroup">
                  <label>Password</label>
                  <div className="passwordField">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      className="showPassBtn"
                      onClick={() => setShowPassword((prev) => !prev)}
                    >
                      {showPassword ? 'Hide' : 'Show'}
                    </button>
                  </div>
                </div>

                <button type="submit" className="submitBtn" disabled={submitting}>
                  {submitting
                    ? 'Please wait...'
                    : isRegister
                    ? 'Create Account'
                    : 'Sign In'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default Auth;