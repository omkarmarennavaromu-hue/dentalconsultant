// script.js - Aurora Smile Dental Hospital AI Consultation System
// Production-quality chat with voice synthesis and recognition

// DOM Elements
const chatBox = document.getElementById('chatBox');
const userInput = document.getElementById('userInput');
const sendButton = document.querySelector('.send-btn');
const micButton = document.querySelector('.mic-btn');

// API Configuration
const API_ENDPOINT = '/api/consult';

// Speech Synthesis Setup
let currentUtterance = null;
let selectedVoice = null;

// Initialize speech voices and select female voice
function initSpeechVoices() {
    return new Promise((resolve) => {
        if (window.speechSynthesis.getVoices().length > 0) {
            selectFemaleVoice();
            resolve();
        } else {
            window.speechSynthesis.onvoiceschanged = () => {
                selectFemaleVoice();
                resolve();
            };
        }
    });
}

function selectFemaleVoice() {
    const voices = window.speechSynthesis.getVoices();
    // Priority: Samantha (macOS), Zira (Windows), Google UK English Female, or any female voice
    const femaleVoices = voices.filter(voice => 
        voice.name.includes('Samantha') ||
        voice.name.includes('Zira') ||
        voice.name.includes('Google UK English Female') ||
        voice.name.includes('Female') ||
        voice.name.includes('Victoria') ||
        (voice.lang.includes('en') && voice.name.toLowerCase().includes('female'))
    );
    
    if (femaleVoices.length > 0) {
        selectedVoice = femaleVoices[0];
        console.log(`Selected female voice: ${selectedVoice.name} (${selectedVoice.lang})`);
    } else if (voices.length > 0) {
        // Fallback to first English voice
        selectedVoice = voices.find(v => v.lang.startsWith('en')) || voices[0];
        console.log(`Fallback voice: ${selectedVoice.name}`);
    }
}

// Add message to chat with animation
function addMessage(text, sender) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${sender}-message`;
    messageDiv.innerText = text;
    messageDiv.style.animation = 'fadeSlide 0.2s ease';
    chatBox.appendChild(messageDiv);
    
    // Auto-scroll to bottom
    chatBox.scrollTop = chatBox.scrollHeight;
}

// Speak text with female AI voice
function speak(text) {
    // Cancel any ongoing speech
    if (window.speechSynthesis.speaking) {
        window.speechSynthesis.cancel();
    }
    
    const utterance = new SpeechSynthesisUtterance(text);
    
    // Apply selected female voice
    if (selectedVoice) {
        utterance.voice = selectedVoice;
    }
    
    // Premium voice settings
    utterance.rate = 0.95;      // Slightly slower for elegance
    utterance.pitch = 1.1;      // Slightly higher pitch for warmth
    utterance.volume = 1.0;     // Full volume
    
    // Language
    utterance.lang = 'en-US';
    
    // Add event handlers for debugging
    utterance.onstart = () => {
        console.log('AI speaking:', text.substring(0, 50));
    };
    
    utterance.onerror = (event) => {
        console.error('Speech synthesis error:', event);
    };
    
    // Store reference to current utterance
    currentUtterance = utterance;
    
    // Speak
    window.speechSynthesis.speak(utterance);
}

// Send message to API and handle response
async function sendMessage() {
    const messageText = userInput.value.trim();
    
    if (!messageText) {
        // Gentle feedback for empty message
        userInput.style.borderColor = '#ff6b6b';
        setTimeout(() => {
            userInput.style.borderColor = 'rgba(72, 187, 255, 0.5)';
        }, 1000);
        return;
    }
    
    // Disable input while processing
    userInput.disabled = true;
    if (sendButton) sendButton.disabled = true;
    if (micButton) micButton.disabled = true;
    
    // Show user message in chat
    addMessage(messageText, 'user');
    
    // Clear input
    userInput.value = '';
    
    // Show typing indicator
    const typingIndicator = document.createElement('div');
    typingIndicator.className = 'message bot-message';
    typingIndicator.innerText = '✨ Aurora AI is thinking...';
    typingIndicator.id = 'typing-indicator';
    chatBox.appendChild(typingIndicator);
    chatBox.scrollTop = chatBox.scrollHeight;
    
    try {
        // Send to API with timeout
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 10000);
        
        const response = await fetch(API_ENDPOINT, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            body: JSON.stringify({ message: messageText }),
            signal: controller.signal
        });
        
        clearTimeout(timeoutId);
        
        // Remove typing indicator
        const indicator = document.getElementById('typing-indicator');
        if (indicator) indicator.remove();
        
        if (!response.ok) {
            throw new Error(`API responded with status ${response.status}`);
        }
        
        const data = await response.json();
        
        if (data.reply && typeof data.reply === 'string') {
            // Show AI reply
            addMessage(data.reply, 'bot');
            
            // Speak the reply with female voice
            speak(data.reply);
        } else {
            throw new Error('Invalid response format');
        }
        
    } catch (error) {
        // Remove typing indicator
        const indicator = document.getElementById('typing-indicator');
        if (indicator) indicator.remove();
        
        console.error('API Error:', error);
        
        // Fallback responses based on error type
        let fallbackMessage = '';
        
        if (error.name === 'AbortError') {
            fallbackMessage = "I'm experiencing network delays. Please check your connection and try again. Our team is available 24/7 for immediate assistance.";
        } else if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
            fallbackMessage = "Unable to connect to our consultation service. Please ensure you're online. You can also call us directly for immediate assistance.";
        } else {
            fallbackMessage = "I'm having trouble processing your request right now. Please try again in a moment, or schedule a callback with our dental concierge team.";
        }
        
        addMessage(fallbackMessage, 'bot');
        speak(fallbackMessage);
        
    } finally {
        // Re-enable input
        userInput.disabled = false;
        if (sendButton) sendButton.disabled = false;
        if (micButton) micButton.disabled = false;
        userInput.focus();
    }
}

// Voice input using Speech Recognition
function startVoice() {
    // Check browser support
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    
    if (!SpeechRecognition) {
        const errorMsg = "Voice recognition is not supported in your browser. Please use Chrome, Edge, or Safari for voice input.";
        addMessage(errorMsg, 'bot');
        speak(errorMsg);
        return;
    }
    
    const recognition = new SpeechRecognition();
    
    // Configure recognition
    recognition.lang = 'en-US';
    recognition.interimResults = false;  // Only final results
    recognition.maxAlternatives = 1;
    recognition.continuous = false;
    
    // Visual feedback for mic button
    if (micButton) {
        micButton.style.transform = 'scale(0.95)';
        micButton.style.background = 'linear-gradient(135deg, #e6f3ff, #ffffff)';
        micButton.style.boxShadow = '0 0 0 3px rgba(30,136,229,0.3)';
    }
    
    // Start listening
    recognition.start();
    
    // Handle successful recognition
    recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        console.log('Voice recognized:', transcript);
        
        // Put text in input field
        userInput.value = transcript;
        
        // Auto-send the message
        sendMessage();
    };
    
    // Handle errors
    recognition.onerror = (event) => {
        console.error('Speech recognition error:', event.error);
        
        let errorMessage = '';
        switch(event.error) {
            case 'not-allowed':
                errorMessage = "Microphone access was denied. Please allow microphone access to use voice input.";
                break;
            case 'no-speech':
                errorMessage = "No speech was detected. Please try speaking again.";
                break;
            case 'audio-capture':
                errorMessage = "No microphone found. Please ensure a microphone is connected.";
                break;
            case 'network':
                errorMessage = "Network error occurred. Please check your connection.";
                break;
            default:
                errorMessage = "Voice recognition failed. Please try again or type your message.";
        }
        
        addMessage(errorMessage, 'bot');
        speak(errorMessage);
        
        // Reset mic button
        if (micButton) {
            micButton.style.transform = '';
            micButton.style.background = '';
            micButton.style.boxShadow = '';
        }
    };
    
    // Reset mic button when done
    recognition.onend = () => {
        if (micButton) {
            micButton.style.transform = '';
            micButton.style.background = '';
            micButton.style.boxShadow = '';
        }
    };
}

// Add keyboard support (Enter key)
function setupEventListeners() {
    if (userInput) {
        userInput.addEventListener('keypress', (event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                if (!userInput.disabled) {
                    sendMessage();
                }
            }
        });
    }
    
    if (sendButton) {
        sendButton.addEventListener('click', sendMessage);
    }
    
    if (micButton) {
        micButton.addEventListener('click', startVoice);
    }
}

// Stop any ongoing speech when page is about to unload
function cleanupSpeech() {
    if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
    }
}

// Initialize the application
async function init() {
    try {
        // Initialize speech voices
        await initSpeechVoices();
        
        // Setup event listeners
        setupEventListeners();
        
        // Add cleanup on page unload
        window.addEventListener('beforeunload', cleanupSpeech);
        
        // Focus input on load
        if (userInput) {
            setTimeout(() => userInput.focus(), 100);
        }
        
        console.log('AI Consultation system initialized with female voice');
        
        // Optional: Welcome message with voice (gentle, not intrusive)
        // Uncomment if you want initial voice greeting
        // setTimeout(() => {
        //     speak("Welcome to Aurora Smile. I'm your AI dental concierge. How may I assist you today?");
        // }, 1000);
        
    } catch (error) {
        console.error('Initialization error:', error);
    }
}

// Start the application when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}

// Export for debugging (optional)
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { sendMessage, startVoice, addMessage, speak };
}
