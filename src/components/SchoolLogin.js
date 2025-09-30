import React, { useState } from 'react';
import { schoolApi } from '../utils/api';

const SchoolLogin = ({ onLogin }) => {
  const [schoolId, setSchoolId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    
    if (!schoolId.trim()) {
      setError('Please enter your school name');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const response = await schoolApi.login(schoolId.trim());
      
      if (response.success) {
        // Store school info in localStorage
        localStorage.setItem('school', JSON.stringify({
          schoolId: schoolId.trim(),
          schoolName: response.schoolName || schoolId.trim(),
          loginTime: new Date().toISOString(),
          messageCount: response.messageCount || 0
        }));
        
        onLogin(schoolId.trim());
      } else {
        setError(response.message || 'Invalid school name. Please try again.');
      }
    } catch (error) {
      console.error('Login error:', error);
      
      // Handle specific error types
      if (error.message.includes('School not found')) {
        setError('School not found. Please check the spelling and try again.');
      } else if (error.message.includes('no messages available')) {
        setError('No student messages found for this school yet.');
      } else if (error.message.includes('required')) {
        setError('Please enter your school name.');
      } else {
        setError('Connection error. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 to-blue-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="bg-white/80 backdrop-blur-md rounded-2xl p-8 border border-gray-200/30 shadow-xl">
          {/* Header */}
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold text-gray-900 mb-2">School Admin Portal</h1>
            <p className="text-gray-600">Access your student messages</p>
          </div>

          {/* Login Form */}
          <form onSubmit={handleLogin} className="space-y-6">
            <div>
              <label htmlFor="schoolId" className="block text-sm font-medium text-gray-700 mb-2">
                School Name
              </label>
              <input
                type="text"
                id="schoolId"
                value={schoolId}
                onChange={(e) => setSchoolId(e.target.value)}
                placeholder="Enter your school name"
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                disabled={loading}
              />
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full px-6 py-3 bg-gray-900 text-white font-medium rounded-lg hover:bg-gray-800 focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <div className="flex items-center justify-center">
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                  Logging in...
                </div>
              ) : (
                'Login'
              )}
            </button>
          </form>

          {/* Info */}
          <div className="mt-6 text-center">
            <p className="text-sm text-gray-500">
              Enter your school name to access student messages and start conversations.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SchoolLogin;