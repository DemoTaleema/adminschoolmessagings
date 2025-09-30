import React, { useState, useEffect } from 'react';
import SchoolLogin from './components/SchoolLogin';
import SchoolDashboard from './components/SchoolDashboard';
import './App.css';

function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [schoolId, setSchoolId] = useState('');

  // Check if school is already logged in
  useEffect(() => {
    const schoolData = localStorage.getItem('school');
    if (schoolData) {
      try {
        const school = JSON.parse(schoolData);
        setSchoolId(school.schoolId);
        setIsLoggedIn(true);
      } catch (error) {
        console.error('Error parsing school data:', error);
        localStorage.removeItem('school');
      }
    }
  }, []);

  const handleLogin = (schoolIdParam) => {
    setSchoolId(schoolIdParam);
    setIsLoggedIn(true);
  };

  const handleLogout = () => {
    localStorage.removeItem('school');
    setIsLoggedIn(false);
    setSchoolId('');
  };

  return (
    <div className="App">
      {isLoggedIn ? (
        <SchoolDashboard 
          schoolId={schoolId} 
          onLogout={handleLogout} 
        />
      ) : (
        <SchoolLogin onLogin={handleLogin} />
      )}
    </div>
  );
}

export default App;
