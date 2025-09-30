import React, { useState, useEffect, useRef } from 'react';
import { schoolApi } from '../utils/api';
import logo from '../assets/icons/logo.svg';

const SchoolDashboard = ({ onLogout }) => {
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [newReply, setNewReply] = useState('');
  const [students, setStudents] = useState([]);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef(null);

  const school = JSON.parse(localStorage.getItem('school') || '{}');

  useEffect(() => {
    fetchMessages();
  }, []);

  const fetchMessages = async () => {
    try {
      setLoading(true);
      console.log('Fetching messages for school:', school.schoolId);
      
      const response = await schoolApi.getSchoolMessages(school.schoolId);
      console.log('Raw API response:', response);
      
      if (response.success) {
        const messagesData = response.messages || [];
        console.log('Raw messages data:', messagesData);
        setMessages(messagesData);
        
        // Group messages by student
        const studentsMap = new Map();
        
        messagesData.forEach(message => {
          const studentKey = `${message.studentEmail}`;
          
          if (!studentsMap.has(studentKey)) {
            studentsMap.set(studentKey, {
              id: studentKey,
              name: message.studentName,
              email: message.studentEmail,
              programTitle: message.programTitle || 'General Inquiry',
              programId: message.programId,
              lastMessage: message.text,
              timestamp: formatTimestamp(message.timestamp),
              unread: message.status === 'unread' ? 1 : 0,
              messages: [],
              allMessageTimestamps: [] // Track all timestamps for proper ordering
            });
          }
          
          const student = studentsMap.get(studentKey);
          
          // Create message object with proper timestamp
          const messageTimestamp = new Date(message.timestamp);
          const originalMessage = {
            id: message.id,
            text: message.text,
            sender: 'student',
            timestamp: formatMessageTime(message.timestamp),
            fullTimestamp: messageTimestamp,
            messageType: message.messageType,
            status: message.status,
            originalMessage: message
          };
          
          student.messages.push(originalMessage);
          student.allMessageTimestamps.push(messageTimestamp);
          
          // If there's a reply, add it as a separate message with proper timestamp
          if (message.reply && message.reply.trim()) {
            // Use replyTimestamp if available, otherwise use message timestamp + 1 minute
            const replyTimestamp = message.replyTimestamp ? 
              new Date(message.replyTimestamp) : 
              new Date(messageTimestamp.getTime() + 60000); // Add 1 minute
              
            const replyMessage = {
              id: message.id + '_reply',
              text: message.reply,
              sender: 'school',
              timestamp: formatMessageTime(replyTimestamp),
              fullTimestamp: replyTimestamp,
              messageType: 'reply',
              status: 'sent',
              replyToMessageId: message.id
            };
            
            student.messages.push(replyMessage);
            student.allMessageTimestamps.push(replyTimestamp);
          }
          
          // Update last message with most recent timestamp
          const latestTimestamp = Math.max(...student.allMessageTimestamps.map(t => t.getTime()));
          const latestMessage = student.messages.find(m => m.fullTimestamp.getTime() === latestTimestamp);
          
          if (latestMessage) {
            student.lastMessage = latestMessage.text;
            student.timestamp = formatTimestamp(latestTimestamp);
            student.lastMessageDate = new Date(latestTimestamp).toISOString();
          }
          
          // Count unread messages properly
          student.unread = student.messages.filter(m => m.sender === 'student' && m.status === 'unread').length;
        });

        const studentsList = Array.from(studentsMap.values());
        
        // Sort messages within each student chronologically by full timestamp
        studentsList.forEach(student => {
          student.messages.sort((a, b) => a.fullTimestamp - b.fullTimestamp);
          
          // Clean up - remove the helper array
          delete student.allMessageTimestamps;
        });
        
        // Sort students by most recent message
        studentsList.sort((a, b) => new Date(b.lastMessageDate || 0) - new Date(a.lastMessageDate || 0));
        
        setStudents(studentsList);
        console.log('Generated students list:', studentsList);
        console.log('Total messages processed:', messagesData.length);
        console.log('Total students:', studentsList.length);
      } else {
        console.log('API response not successful:', response);
      }
    } catch (error) {
      console.error('Error fetching messages:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatTimestamp = (timestamp) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins} min ago`;
    if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
    if (diffDays < 7) return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
    
    return date.toLocaleDateString();
  };

  const formatMessageTime = (timestamp) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  // Filter students based on search query
  const filteredStudents = students.filter(student =>
    student.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    student.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
    student.programTitle.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Generate avatar initials
  const getInitials = (name) => {
    return name
      .split(' ')
      .map(word => word[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  // Generate avatar color based on name
  const getAvatarColor = (name) => {
    const colors = [
      'bg-blue-500', 'bg-green-500', 'bg-purple-500', 'bg-pink-500',
      'bg-indigo-500', 'bg-yellow-500', 'bg-red-500', 'bg-teal-500'
    ];
    const index = name.length % colors.length;
    return colors[index];
  };

  // Send reply
  const sendReply = async (e) => {
    e.preventDefault();
    if (!newReply.trim() || !selectedStudent) return;

    setSending(true);
    
    try {
      // Find the most recent message from this student to reply to
      const lastStudentMessage = selectedStudent.messages
        .filter(msg => msg.sender === 'student' && msg.originalMessage)
        .pop(); // Get the last (most recent) message

      if (!lastStudentMessage) {
        alert('No student message found to reply to');
        setSending(false);
        return;
      }

      const response = await schoolApi.replyToMessage(
        school.schoolId, 
        lastStudentMessage.originalMessage.id, 
        newReply
      );

      if (response.success) {
        // Add reply to UI immediately for better UX with proper timestamp
        const replyTimestamp = new Date();
        const replyMessage = {
          id: lastStudentMessage.originalMessage.id + '_reply_' + Date.now(),
          text: newReply,
          sender: 'school',
          timestamp: formatMessageTime(replyTimestamp),
          fullTimestamp: replyTimestamp,
          status: 'sent',
          messageType: 'reply',
          replyToMessageId: lastStudentMessage.originalMessage.id
        };

        // Update selected student with new reply - insert in correct chronological order
        setSelectedStudent(prevStudent => {
          const updatedMessages = [...prevStudent.messages, replyMessage].sort((a, b) => 
            a.fullTimestamp - b.fullTimestamp
          );
          
          return {
            ...prevStudent,
            messages: updatedMessages,
            lastMessage: replyMessage.text,
            timestamp: 'Just now',
            lastMessageDate: replyTimestamp.toISOString(),
            unread: 0 // Mark as read when replying
          };
        });

        // Update students list with proper sorting
        setStudents(prevStudents =>
          prevStudents.map(student => {
            if (student.id === selectedStudent.id) {
              const updatedMessages = [...student.messages, replyMessage].sort((a, b) => 
                a.fullTimestamp - b.fullTimestamp
              );
              
              return {
                ...student,
                messages: updatedMessages,
                lastMessage: replyMessage.text,
                timestamp: 'Just now',
                lastMessageDate: replyTimestamp.toISOString(),
                unread: 0
              };
            }
            return student;
          })
        );

        setNewReply('');
        
        // Scroll to bottom after sending reply
        setTimeout(() => {
          messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        }, 100);
      } else {
        alert('Failed to send reply: ' + response.message);
      }
    } catch (error) {
      console.error('Error sending reply:', error);
      alert('Failed to send reply. Please try again.');
    } finally {
      setSending(false);
    }
  };

  // Scroll to bottom of messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [selectedStudent?.messages]);

  return (
    <div className="h-screen bg-gradient-to-br from-orange-50 to-blue-50 flex flex-col">
      {/* Header */}
      <div className="bg-white/20 backdrop-blur-md border-b border-gray-200/50 shadow-sm">
        <div className="flex items-center justify-between p-4">
          <div className="flex items-center space-x-3">
            <img src={logo} alt="Taleema" className="h-8 w-8" />
            <div>
              <h1 className="text-xl font-bold text-gray-900">{school.schoolName || school.schoolId}</h1>
              <p className="text-sm text-gray-600">School Admin Portal</p>
            </div>
          </div>
          <div className="flex items-center space-x-3">
            <button
              onClick={fetchMessages}
              className="px-3 py-1 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors text-sm font-medium flex items-center space-x-1"
              disabled={loading}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              <span>{loading ? 'Refreshing...' : 'Refresh'}</span>
            </button>
            <button
              onClick={onLogout}
              className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors text-sm font-medium"
            >
              Logout
            </button>
          </div>
        </div>
      </div>

      {/* Main Chat Interface */}
      <div className="flex-1 flex min-h-0">
        {/* Students Sidebar */}
        <div className="w-80 bg-white/20 backdrop-blur-md border-r border-gray-200/50 shadow-lg flex flex-col">
          {/* Search Header */}
          <div className="p-3">
            <div className="relative">
              <input
                type="text"
                placeholder="Search students..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-200/50 rounded-full focus:outline-none focus:border-gray-300/70 transition-colors text-sm bg-white/30 backdrop-blur-sm shadow-sm"
              />
              <svg className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
          </div>

          {/* Students List */}
          <div className="flex-1 overflow-y-auto">
            {loading ? (
              <div className="p-4 text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900 mx-auto"></div>
                <p className="text-sm text-gray-600 mt-2">Loading messages...</p>
              </div>
            ) : filteredStudents.length === 0 ? (
              <div className="p-4 text-center">
                <div className="w-12 h-12 bg-gray-200 rounded-full flex items-center justify-center mx-auto mb-3">
                  <svg className="w-6 h-6 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                  </svg>
                </div>
                <p className="text-sm text-gray-600">No student messages yet</p>
                <p className="text-xs text-gray-500 mt-1">Students will appear here when they send messages</p>
              </div>
            ) : (
              filteredStudents.map((student) => (
                <div
                  key={student.id}
                  onClick={() => setSelectedStudent(student)}
                  className={`p-2.5 cursor-pointer transition-colors hover:bg-white/20 rounded-lg mx-2 my-1 ${
                    selectedStudent?.id === student.id ? 'bg-white/30' : ''
                  }`}
                >
                  <div className="flex items-center space-x-3">
                    {/* Avatar */}
                    <div className={`w-10 h-10 rounded-full ${getAvatarColor(student.name)} flex items-center justify-center text-white font-semibold text-sm relative`}>
                      {getInitials(student.name)}
                      {student.unread > 0 && (
                        <div className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center">
                          {student.unread}
                        </div>
                      )}
                    </div>

                    {/* Student Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-semibold text-gray-900 truncate">
                          {student.name}
                        </h3>
                        <span className="text-xs text-gray-500 ml-2">
                          {student.timestamp}
                        </span>
                      </div>
                      {/* Program Title */}
                      <p className="text-xs text-blue-600 truncate mb-1">
                        {student.programTitle}
                      </p>
                      <div className="flex items-center justify-between">
                        <p className="text-sm text-gray-600 truncate">
                          {student.lastMessage}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Messages Area */}
        <div className="flex-1 flex flex-col">
          {selectedStudent ? (
            <>
              {/* Chat Header - Student Info */}
              <div className="p-3 mx-3 mt-3 bg-white/20 backdrop-blur-md rounded-xl">
                <div className="flex items-center gap-3">
                  <div className={`w-8 h-8 rounded-full ${getAvatarColor(selectedStudent.name)} flex items-center justify-center text-white font-semibold text-xs`}>
                    {getInitials(selectedStudent.name)}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-semibold text-gray-900">
                        {selectedStudent.name}
                      </h2>
                      <span className="text-sm text-gray-500">
                        ({selectedStudent.email})
                      </span>
                    </div>
                    <p className="text-sm text-blue-600">
                      {selectedStudent.programTitle}
                    </p>
                  </div>
                </div>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-3 space-y-4">
                {selectedStudent.messages.map((message) => (
                  <div
                    key={message.id}
                    className={`flex ${message.sender === 'school' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div className={`max-w-xs lg:max-w-md px-4 py-2 rounded-2xl ${
                      message.sender === 'school'
                        ? 'bg-blue-500 text-white rounded-br-md'
                        : 'bg-white/20 backdrop-blur-sm text-gray-900 rounded-bl-md shadow-sm'
                    }`}>
                      <p className="text-sm">{message.text}</p>
                      <p className={`text-xs mt-1 ${
                        message.sender === 'school' ? 'text-blue-100' : 'text-gray-500'
                      }`}>
                        {message.timestamp}
                      </p>
                    </div>
                  </div>
                ))}
                <div ref={messagesEndRef} />
              </div>

              {/* Reply Input */}
              <div className="p-3">
                <form onSubmit={sendReply}>
                  <div className="relative w-full max-w-lg mx-auto">
                    <textarea
                      value={newReply}
                      onChange={(e) => setNewReply(e.target.value)}
                      placeholder="Type your reply..."
                      className="w-full px-4 py-2.5 pr-12 border border-gray-200 focus:outline-none focus:border-gray-900 transition-all duration-200 text-sm bg-white resize-none overflow-hidden"
                      rows="1"
                      style={{ 
                        minHeight: '40px', 
                        maxHeight: '120px', 
                        borderRadius: '20px' 
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          sendReply(e);
                        }
                      }}
                      disabled={sending}
                    />
                    <button
                      type="submit"
                      disabled={!newReply.trim() || sending}
                      className="absolute right-2 top-1/2 transform -translate-y-1/2 w-8 h-8 bg-gray-900 text-white rounded-full flex items-center justify-center hover:bg-gray-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {sending ? (
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                      ) : (
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                        </svg>
                      )}
                    </button>
                  </div>
                </form>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center bg-white/20 backdrop-blur-md rounded-xl p-8 mx-4 border border-gray-200/30">
                <div className="w-16 h-16 bg-white/30 rounded-full flex items-center justify-center mx-auto mb-4 border border-gray-200/20">
                  <svg className="w-8 h-8 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                  </svg>
                </div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Select a student</h3>
                <p className="text-gray-600">Choose a student to view their messages and reply</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SchoolDashboard;