// Tunnel backend base URL
const TUNNEL_BASE_URL = 'https://endpoints-tunnel.vercel.app';

// API utility functions for school admin
export const schoolApi = {
  // School authentication with validation
  login: async (schoolId) => {
    try {
      console.log('Attempting login for school:', schoolId);
      
      const response = await fetch(`${TUNNEL_BASE_URL}/api/school/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ schoolId: schoolId.trim() })
      });

      const data = await response.json();
      console.log('Login response:', data);

      if (!response.ok) {
        throw new Error(data.message || `Login failed with status ${response.status}`);
      }

      return data;
    } catch (error) {
      console.error('Login error:', error);
      throw error;
    }
  },

  // Get messages using POST with payload
  getSchoolMessages: async (schoolId) => {
    try {
      console.log('Getting messages for school:', schoolId);
      
      const response = await fetch(`${TUNNEL_BASE_URL}/api/school/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ schoolId: schoolId.trim() })
      });

      const data = await response.json();
      console.log('Messages response:', data);

      if (!response.ok) {
        throw new Error(data.message || `Failed to get messages: ${response.status}`);
      }

      return data;
    } catch (error) {
      console.error('Get messages error:', error);
      throw error;
    }
  },

  // Reply to a message using POST with payload
  replyToMessage: async (schoolId, messageId, replyText) => {
    try {
      console.log('Sending reply:', { schoolId, messageId, replyText });
      
      const response = await fetch(`${TUNNEL_BASE_URL}/api/school/reply`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ 
          schoolId: schoolId.trim(), 
          messageId: messageId,
          reply: replyText.trim()
        })
      });

      const data = await response.json();
      console.log('Reply response:', data);

      if (!response.ok) {
        throw new Error(data.message || `Failed to send reply: ${response.status}`);
      }

      return data;
    } catch (error) {
      console.error('Send reply error:', error);
      throw error;
    }
  },

  // Get conversation thread (backward compatibility URL-based endpoint)
  getConversation: async (schoolId, conversationId) => {
    try {
      const encodedSchoolId = encodeURIComponent(schoolId);
      const response = await fetch(`${TUNNEL_BASE_URL}/api/school/${encodedSchoolId}/conversation/${conversationId}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        }
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || `Failed to get conversation: ${response.status}`);
      }

      return data;
    } catch (error) {
      console.error('Get conversation error:', error);
      throw error;
    }
  }
};