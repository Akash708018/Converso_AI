// Client-side session management utilities

export class SessionManager {
  constructor() {
    this.refreshPromise = null;
  }

  // Check if user is authenticated
  async isAuthenticated() {
    try {
      const response = await fetch('/api/auth/me', {
        credentials: 'include'
      });
      return response.ok;
    } catch (error) {
      console.error('Auth check failed:', error);
      return false;
    }
  }

  // Get current user info
  async getCurrentUser() {
    try {
      const response = await fetch('/api/auth/me', {
        credentials: 'include'
      });
      
      if (response.ok) {
        return await response.json();
      }
      return null;
    } catch (error) {
      console.error('Failed to get current user:', error);
      return null;
    }
  }

  // Refresh access token
  async refreshToken() {
    if (this.refreshPromise) {
      return this.refreshPromise;
    }

    this.refreshPromise = this._performRefresh();
    return this.refreshPromise;
  }

  async _performRefresh() {
    try {
      const response = await fetch('/api/auth/refresh', {
        method: 'POST',
        credentials: 'include'
      });

      if (response.ok) {
        return true;
      }
      return false;
    } catch (error) {
      console.error('Token refresh failed:', error);
      return false;
    } finally {
      this.refreshPromise = null;
    }
  }

  // Logout user
  async logout() {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include'
      });
      
      // Redirect to login page
      window.location.href = '/auth/login';
    } catch (error) {
      console.error('Logout failed:', error);
      // Still redirect even if logout request fails
      window.location.href = '/auth/login';
    }
  }

  // Get active sessions
  async getActiveSessions() {
    try {
      const response = await fetch('/api/auth/sessions', {
        credentials: 'include'
      });
      
      if (response.ok) {
        const data = await response.json();
        return data.sessions;
      }
      return [];
    } catch (error) {
      console.error('Failed to get sessions:', error);
      return [];
    }
  }

  // Invalidate specific session
  async invalidateSession(sessionId) {
    try {
      const response = await fetch('/api/auth/sessions', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ sessionId }),
        credentials: 'include'
      });
      
      return response.ok;
    } catch (error) {
      console.error('Failed to invalidate session:', error);
      return false;
    }
  }

  // Invalidate all sessions
  async invalidateAllSessions() {
    try {
      const response = await fetch('/api/auth/sessions', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ allSessions: true }),
        credentials: 'include'
      });
      
      return response.ok;
    } catch (error) {
      console.error('Failed to invalidate all sessions:', error);
      return false;
    }
  }

  // Make authenticated request with automatic token refresh
  async authenticatedFetch(url, options = {}) {
    let response = await fetch(url, {
      ...options,
      credentials: 'include'
    });

    // If token expired, try to refresh
    if (response.status === 401) {
      const refreshed = await this.refreshToken();
      if (refreshed) {
        // Retry the request with new token
        response = await fetch(url, {
          ...options,
          credentials: 'include'
        });
      } else {
        // Refresh failed, redirect to login
        this.logout();
        return null;
      }
    }

    return response;
  }
}

// Create singleton instance
export const sessionManager = new SessionManager();

// Auto-refresh token before expiry
export function setupTokenRefresh() {
  // Refresh token 2 minutes before expiry (13 minutes after login)
  setInterval(async () => {
    const isAuth = await sessionManager.isAuthenticated();
    if (isAuth) {
      await sessionManager.refreshToken();
    }
  }, 13 * 60 * 1000); // 13 minutes
}
