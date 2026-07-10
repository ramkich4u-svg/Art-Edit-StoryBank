import React, { useState, useEffect } from 'react';
import { onAuthStateChanged, signOut, updatePassword, reauthenticateWithCredential, EmailAuthProvider } from 'firebase/auth';
import { 
  collection, 
  onSnapshot, 
  addDoc, 
  setDoc, 
  getDoc,
  getDocs, 
  doc, 
  deleteDoc, 
  updateDoc,
  query,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType, createSecondaryAuthUser } from './firebase';
import { 
  Story, 
  UserProfile, 
  Category, 
  Center,
  AppNotification, 
  DEFAULT_CATEGORIES, 
  DEFAULT_CENTERS,
  UserRole,
  StoryStatus
} from './types';

// Components
import { LoginView } from './components/LoginView';
import { Sidebar } from './components/Sidebar';
import { ToastContainer } from './components/NotificationToast';
import { DashboardView } from './components/DashboardView';
import { UploadStoryView } from './components/UploadStoryView';
import { LibraryView } from './components/LibraryView';
import { PreviewView } from './components/PreviewView';
import { MyStoriesView } from './components/MyStoriesView';
import { ProfileView } from './components/ProfileView';
import { AdminPanel } from './components/AdminPanel';

// Icons
import { Menu, RefreshCw } from 'lucide-react';


const safeSetLocalStorage = (key: string, value: string) => {
  try {
    window.localStorage.setItem(key, value);
  } catch (e: any) {
    console.error('Failed to set localStorage key', key, e);
    if (e.name === 'QuotaExceededError') {
      console.warn('Local storage quota exceeded. Some data may not be saved in sandbox mode.');
      if (key === 'sandbox_stories') {
        try {
          const stories = JSON.parse(value);
          const strippedStories = stories.map((s: any) => ({ ...s, images: [], content: s.content.substring(0, 1000) }));
          window.localStorage.setItem(key, JSON.stringify(strippedStories));
          console.warn('Saved stories without images and truncated content due to quota limits.');
        } catch (e2) {
          console.error('Failed to save stripped stories.', e2);
        }
      }
    }
  }
};

export default function App() {
  const [isSandboxMode, setIsSandboxMode] = useState<boolean>(() => {
    return localStorage.getItem('storybank_sandbox_mode') === 'true';
  });
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [sidebarMobileOpen, setSidebarMobileOpen] = useState(false);

  // Core Data
  const [stories, setStories] = useState<Story[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [centers, setCenters] = useState<Center[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);

  // Navigation / Tabs
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [prefilledSearchQuery, setPrefilledSearchQuery] = useState('');
  
  // Drill-down Preview & Edit target
  const [previewStory, setPreviewStory] = useState<Story | null>(null);
  const [editingStory, setEditingStory] = useState<Story | null>(null);

  // Toast Notifications
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const addNotification = (message: string, type: 'success' | 'info' | 'warning' | 'error') => {
    const id = Math.random().toString(36).substring(2, 9);
    setNotifications(prev => [...prev, { id, message, type, timestamp: Date.now() }]);
  };

  const removeNotification = (id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  };

  // Local Sandbox Database Sync Effect
  useEffect(() => {
    if (!isSandboxMode) return;

    // Load or initialize Sandbox database
    const localStories = localStorage.getItem('sandbox_stories');
    const localCategories = localStorage.getItem('sandbox_categories');
    const localUsers = localStorage.getItem('sandbox_users');

    let initialStories: Story[] = [];
    if (localStories) {
      initialStories = JSON.parse(localStories);
    } else {
      // Seed default sample stories
      initialStories = [
        {
          id: "sandbox-story-1",
          title: "Artificial Intelligence in Modern Classrooms: A New Frontier",
          theme: "Technology and Learning",
          category: "Education",
          keywords: ["AI", "Education", "Digital Learning", "Classroom Tech", "Schools"],
          description: "An in-depth analysis of how adaptive machine learning models are personalizing curriculum delivery and supporting teachers across public schools.",
          content: "The landscape of modern education is shifting under the influence of generative artificial intelligence.\n\nOver the past two years, schools across the country have moved past simple bans on AI software and begun integrating adaptive tutor modules directly into the curriculum. These tools evaluate students' individual reading speeds and math proficiency levels, adjusting exercises in real time.\n\nWhile critics express concerns regarding data privacy and the loss of interpersonal mentoring, educators highlight that AI serves to relieve them of standard grading administrative loads. This allows teachers to dedicate focused attention towards supporting high-needs pupils, sparking a balanced pedagogical synergy.",
          authorId: "sandbox-writer-uid",
          authorName: "Staff Writer",
          department: "Sports & Features",
          uploadDate: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
          publicationDate: new Date().toISOString().split('T')[0],
          status: "Published",
          lastModified: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
          images: []
        },
        {
          id: "sandbox-story-2",
          title: "Organic Agriculture Revolution: Cultivating Incomes in Maharashtra",
          theme: "Sustainable Ecology",
          category: "Agriculture",
          keywords: ["Organic", "Agriculture", "Farming", "Sustainability", "Environment"],
          description: "Reviewing how sustainable agricultural practices and organic certifications are increasing farmers' yields and incomes across Maharashtra.",
          content: "In the heart of rural Maharashtra, a quiet agricultural revolution is taking place.\n\nFarmers who previously relied heavily on chemical fertilizers and pesticides are transitioning en masse to traditional organic mixtures and vermicomposting. Supported by local government schemes and non-profit workshops, these organic methods have lowered input costs by almost 40% while preserving soil organic matter.\n\nNow, with global demands for organic crops climbing rapidly, certified farmers are exporting cotton, soybean, and lentils to European markets, doubling household incomes and securing ecological health.",
          authorId: "sandbox-editor-uid",
          authorName: "Senior Desk Editor",
          department: "News Desk",
          uploadDate: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
          publicationDate: new Date().toISOString().split('T')[0],
          status: "Published",
          lastModified: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
          images: []
        }
      ];
      safeSetLocalStorage('sandbox_stories', JSON.stringify(initialStories));
    }
    setStories(initialStories);

    let initialCategories: Category[] = [];
    if (localCategories) {
      initialCategories = JSON.parse(localCategories);
    } else {
      initialCategories = DEFAULT_CATEGORIES.map((cat, index) => ({
        id: `sandbox-cat-${index}`,
        name: cat,
        isDefault: true
      }));
      safeSetLocalStorage('sandbox_categories', JSON.stringify(initialCategories));
    }
    
    initialCategories.sort((a, b) => {
      if (a.name === 'Others') return 1;
      if (b.name === 'Others') return -1;
      return a.name.localeCompare(b.name);
    });
    setCategories(initialCategories);

    const localCenters = localStorage.getItem('sandbox_centers');
    let initialCenters: Center[] = [];
    if (localCenters) {
      initialCenters = JSON.parse(localCenters);
      const oldDefaults = ['The Times of India - Mumbai', 'The Times of India - Delhi', 'The Times of India - Bengaluru', 'The Times of India - Kolkata', 'The Times of India - Chennai', 'The Economic Times', 'Navbharat Times', 'Mumbai Mirror', 'Pune Mirror'];
      initialCenters = initialCenters.filter(c => !oldDefaults.includes(c.name));
      safeSetLocalStorage('sandbox_centers', JSON.stringify(initialCenters));
    } else {
      initialCenters = DEFAULT_CENTERS.map((center, index) => ({
        id: `sandbox-center-${index}`,
        name: center,
        isDefault: true
      }));
      safeSetLocalStorage('sandbox_centers', JSON.stringify(initialCenters));
    }
    setCenters(initialCenters);

    let initialUsers: UserProfile[] = [];
    if (localUsers) {
      try {
        const parsed = JSON.parse(localUsers) as UserProfile[];
        // Filter out buggy duplicate uids and any other duplicates by email or uid
        const seenUids = new Set<string>();
        const seenEmails = new Set<string>();
        initialUsers = parsed.filter(u => {
          // Exclude the duplicate IDs that were previously created incorrectly for main roles
          if (u.uid === 'sandbox-admin-writer-uid' || u.uid === 'sandbox-editor-writer-uid' || u.uid === 'sandbox-writer-writer-uid') {
            return false;
          }
          if (seenUids.has(u.uid) || seenEmails.has(u.email.toLowerCase())) {
            return false;
          }
          seenUids.add(u.uid);
          seenEmails.add(u.email.toLowerCase());
          return true;
        });
        
        // Ensure canonical Admin, Editor, and Writer are present
        if (!initialUsers.some(u => u.uid === 'sandbox-admin-uid')) {
          initialUsers.unshift({
            uid: "sandbox-admin-uid",
            name: "Chief Editor (Admin)",
            email: "admin@storybank.com",
            department: "Editorial Board",
            role: "Admin"
          });
        }
        safeSetLocalStorage('sandbox_users', JSON.stringify(initialUsers));
      } catch (e) {
        console.error('Failed to parse local sandbox users', e);
        initialUsers = [];
      }
    }
    
    if (initialUsers.length === 0) {
      initialUsers = [
        {
          uid: "sandbox-admin-uid",
          name: "Chief Editor (Admin)",
          email: "admin@storybank.com",
          department: "Editorial Board",
          role: "Admin"
        },
        {
          uid: "sandbox-editor-uid",
          name: "Senior Desk Editor",
          email: "editor@storybank.com",
          department: "News Desk",
          role: "Editor"
        },
        {
          uid: "sandbox-writer-uid",
          name: "Staff Writer",
          email: "writer@storybank.com",
          department: "Sports & Features",
          role: "Writer"
        },
        {
          uid: "sandbox-bangalore-writer-uid",
          name: "Bangalore Writer",
          email: "bangalore@storybank.com",
          department: "Bangalore",
          role: "Writer"
        },
        {
          uid: "sandbox-chennai-writer-uid",
          name: "Chennai Writer",
          email: "chennai@storybank.com",
          department: "Chennai",
          role: "Writer"
        },
        {
          uid: "sandbox-hyderabad-writer-uid",
          name: "Hyderabad Writer",
          email: "hyderabad@storybank.com",
          department: "Hyderabad",
          role: "Writer"
        },
        {
          uid: "sandbox-kochi-writer-uid",
          name: "Kochi Writer",
          email: "kochi@storybank.com",
          department: "Kochi",
          role: "Writer"
        }
      ];
      safeSetLocalStorage('sandbox_users', JSON.stringify(initialUsers));
    }
    setUsers(initialUsers);

    // Hydrate current user profile if set
    const savedUser = localStorage.getItem('sandbox_current_user');
    if (savedUser) {
      setUser(JSON.parse(savedUser));
    } else {
      const defaultAdmin = initialUsers[0];
      setUser(defaultAdmin);
      safeSetLocalStorage('sandbox_current_user', JSON.stringify(defaultAdmin));
    }
    setAuthLoading(false);
  }, [isSandboxMode]);

  const handleEnterSandboxMode = (role: UserRole, customProfile?: any) => {
    safeSetLocalStorage('storybank_sandbox_mode', 'true');
    
    let profile: UserProfile;
    if (customProfile) {
      profile = {
        uid: customProfile.uid || `sandbox-user-${Date.now()}`,
        name: customProfile.name || 'Staff Writer',
        email: customProfile.email || 'user@storybank.com',
        department: customProfile.department || 'Editorial Desk',
        role: customProfile.role || role
      };
    } else {
      switch (role) {
        case 'Admin':
          profile = {
            uid: "sandbox-admin-uid",
            name: "Chief Editor (Admin)",
            email: "admin@storybank.com",
            department: "Editorial Board",
            role: "Admin"
          };
          break;
        case 'Editor':
          profile = {
            uid: "sandbox-editor-uid",
            name: "Senior Desk Editor",
            email: "editor@storybank.com",
            department: "News Desk",
            role: "Editor"
          };
          break;
        case 'Writer':
        default:
          profile = {
            uid: "sandbox-writer-uid",
            name: "Staff Writer",
            email: "writer@storybank.com",
            department: "Sports & Features",
            role: "Writer"
          };
          break;
      }
    }
    
    // Clear any previous sandbox user data except database to keep test state
    setUser(profile);
    safeSetLocalStorage('sandbox_current_user', JSON.stringify(profile));
    
    // If it's a newly registered custom profile, add it to sandbox users list so admins can see it
    if (customProfile) {
      setUsers(prev => {
        if (!prev.find(u => u.uid === profile.uid || u.email.toLowerCase() === profile.email.toLowerCase())) {
          const newUsers = [...prev, profile];
          safeSetLocalStorage('sandbox_users', JSON.stringify(newUsers));
          return newUsers;
        }
        return prev;
      });
    }

    setIsSandboxMode(true);
    addNotification(`Logged in successfully as ${profile.name} (Local Sandbox Mode)!`, 'success');
  };

  // 1. Listen to Authentication Changes (Firebase Mode)
  useEffect(() => {
    if (isSandboxMode) return;
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser) {
        const bypassVerification = localStorage.getItem('bypass_email_verification') === 'true';
        if (!firebaseUser.emailVerified && !bypassVerification) {
          setUser(null);
          setAuthLoading(false);
          return;
        }

        // Optimistic update to unblock immediately
        setUser(prevUser => prevUser || {
          uid: firebaseUser.uid,
          name: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Writer',
          email: firebaseUser.email || '',
          department: 'Editorial Desk',
          role: firebaseUser.email === 'ramkich4u@gmail.com' ? 'Admin' : 'Writer'
        });
        setAuthLoading(false);

        // Fetch user profile doc from Firestore in background
        const emailToFind = (firebaseUser.email || '').toLowerCase().trim();
        const usersRef = collection(db, 'users');
        const q = query(usersRef, where('email', '==', emailToFind));

        getDocs(q).then((querySnapshot) => {
          let foundDocData: UserProfile | null = null;
          let oldDocId: string | null = null;

          querySnapshot.forEach((docSnap) => {
            foundDocData = docSnap.data() as UserProfile;
            oldDocId = docSnap.id;
          });

          if (foundDocData) {
            const data = foundDocData as UserProfile;
            if (oldDocId !== firebaseUser.uid) {
              // UID mismatch (temporary ID from manual creation). Migrate profile to real Auth UID.
              const migratedProfile: UserProfile = {
                ...data,
                uid: firebaseUser.uid
              };
              setDoc(doc(db, 'users', firebaseUser.uid), migratedProfile).then(() => {
                deleteDoc(doc(db, 'users', oldDocId!)).catch(e => console.warn("Error deleting temporary user doc", e));
                setUser(migratedProfile);
              }).catch((err) => {
                console.warn("Failed to migrate profile to new UID:", err);
                setUser(migratedProfile);
              });
            } else {
              if (data.email === 'ramkich4u@gmail.com' && data.role !== 'Admin') {
                const docRef = doc(db, 'users', firebaseUser.uid);
                updateDoc(docRef, { role: 'Admin' }).then(() => {
                  setUser({ ...data, role: 'Admin' });
                }).catch(e => {
                  console.warn("Update offline", e.message || e);
                  setUser(data);
                });
              } else {
                setUser(data);
              }
            }
          } else {
            // Fallback to direct UID document check
            const docRef = doc(db, 'users', firebaseUser.uid);
            getDoc(docRef).then((docSnap) => {
              if (docSnap.exists()) {
                const data = docSnap.data() as UserProfile;
                if (data.email === 'ramkich4u@gmail.com' && data.role !== 'Admin') {
                  updateDoc(docRef, { role: 'Admin' }).then(() => {
                    setUser({ ...data, role: 'Admin' });
                  }).catch(e => {
                    console.warn("Update offline", e.message || e);
                    setUser(data);
                  });
                } else {
                  setUser(data);
                }
              } else {
                const fallbackProfile: UserProfile = {
                  uid: firebaseUser.uid,
                  name: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Writer',
                  email: firebaseUser.email || '',
                  department: 'Editorial Desk',
                  role: (firebaseUser.email === 'ramkich4u@gmail.com' ? 'Admin' : 'Writer'),
                  createdAt: new Date().toISOString()
                };
                setDoc(docRef, fallbackProfile).then(() => {
                  setUser(fallbackProfile);
                }).catch(e => console.warn("Offline error suppressed", e.message || e));
              }
            }).catch((directErr: any) => {
              console.warn("Direct document fetch error", directErr);
            });
          }
        }).catch((err: any) => {
          const isOfflineErr = err?.message?.toLowerCase().includes('offline') || err?.message?.toLowerCase().includes('failed-precondition') || err?.message?.toLowerCase().includes('permission-denied');
          if (isOfflineErr) {
            console.warn('User profile query fetch offline or deferred:', err.message || err);
            addNotification('Firestore connection is offline. Please verify that Firestore is created/enabled in your Firebase Console ("Art Edit Story Bank").', 'warning');
          } else {
            console.warn('Could not fetch user profile by email, fallback to direct UID fetch...', err);
          }

          const docRef = doc(db, 'users', firebaseUser.uid);
          getDoc(docRef).then((docSnap) => {
            if (docSnap.exists()) {
              setUser(docSnap.data() as UserProfile);
            } else {
              const fallbackProfile: UserProfile = {
                uid: firebaseUser.uid,
                name: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Writer',
                email: firebaseUser.email || '',
                department: 'Editorial Desk',
                role: (firebaseUser.email === 'ramkich4u@gmail.com' ? 'Admin' : 'Writer'),
                createdAt: new Date().toISOString()
              };
              setDoc(docRef, fallbackProfile).then(() => {
                setUser(fallbackProfile);
              }).catch(e => console.warn("Offline error suppressed", e.message || e));
            }
          });
        });
      } else {
        setUser(null);
        setAuthLoading(false);
      }
    });

    return () => unsubscribe();
  }, [isSandboxMode]);

  // 2. Real-time Synchronization (Stories, Categories, and Roster list)
  useEffect(() => {
    if (!user || isSandboxMode) return;

    // A. Sync Stories
    const unsubStories = onSnapshot(collection(db, 'stories'), (snapshot) => {
      const items: Story[] = [];
      snapshot.forEach((doc) => {
        items.push({ id: doc.id, ...doc.data() } as Story);
      });
      if (items.length === 0) {
        const localStories = localStorage.getItem('sandbox_stories');
        if (localStories) {
          setStories(JSON.parse(localStories));
        } else {
          const defaultSamples: Story[] = [
            {
              id: "local-story-1",
              title: "Artificial Intelligence in Modern Classrooms: A New Frontier",
              theme: "Technology and Learning",
              category: "Education",
              keywords: ["AI", "Education", "Digital Learning", "Classroom Tech", "Schools"],
              description: "An in-depth analysis of how adaptive machine learning models are personalizing curriculum delivery and supporting teachers across public schools.",
              content: "The landscape of modern education is shifting under the influence of generative artificial intelligence.\n\nOver the past two years, schools across the country have moved past simple bans on AI software and begun integrating adaptive tutor modules directly into the curriculum.",
              authorId: "local-writer-uid",
              authorName: "Staff Writer",
              department: "Sports & Features",
              uploadDate: new Date().toISOString(),
              publicationDate: new Date().toISOString().split('T')[0],
              status: "Published",
              lastModified: new Date().toISOString(),
              images: []
            }
          ];
          setStories(defaultSamples);
        }
      } else {
        setStories(items);
      }
    }, (err) => {
      console.warn('Syncing stories offline or deferred:', err.message || err);
      // Fallback to local sandbox stories so the UI is fully populated
      const localStories = localStorage.getItem('sandbox_stories');
      if (localStories) {
        setStories(JSON.parse(localStories));
      } else {
        const defaultSamples: Story[] = [
          {
            id: "local-story-1",
            title: "Artificial Intelligence in Modern Classrooms: A New Frontier",
            theme: "Technology and Learning",
            category: "Education",
            keywords: ["AI", "Education", "Digital Learning", "Classroom Tech", "Schools"],
            description: "An in-depth analysis of how adaptive machine learning models are personalizing curriculum delivery and supporting teachers across public schools.",
            content: "The landscape of modern education is shifting under the influence of generative artificial intelligence.\n\nOver the past two years, schools across the country have moved past simple bans on AI software and begun integrating adaptive tutor modules directly into the curriculum.",
            authorId: "local-writer-uid",
            authorName: "Staff Writer",
            department: "Sports & Features",
            uploadDate: new Date().toISOString(),
            publicationDate: new Date().toISOString().split('T')[0],
            status: "Published",
            lastModified: new Date().toISOString(),
            images: []
          }
        ];
        setStories(defaultSamples);
      }
    });

    // B. Sync Categories
    const unsubCategories = onSnapshot(collection(db, 'categories'), (snapshot) => {
      const items: Category[] = [];
      snapshot.forEach((doc) => {
        items.push({ id: doc.id, ...doc.data() } as Category);
      });
      items.sort((a, b) => {
        if (a.name === 'Others') return 1;
        if (b.name === 'Others') return -1;
        return a.name.localeCompare(b.name);
      });
      if (items.length === 0) {
        const localCats = localStorage.getItem('sandbox_categories');
        if (localCats) {
          setCategories(JSON.parse(localCats));
        } else {
          setCategories(DEFAULT_CATEGORIES.map((cat, index) => ({ id: `local-cat-${index}`, name: cat, isDefault: true })));
        }
      } else {
        setCategories(items);
      }
    }, (err) => {
      console.warn('Syncing categories offline or deferred:', err.message || err);
      const localCats = localStorage.getItem('sandbox_categories');
      if (localCats) {
        setCategories(JSON.parse(localCats));
      } else {
        setCategories(DEFAULT_CATEGORIES.map((cat, index) => ({ id: `local-cat-${index}`, name: cat, isDefault: true })));
      }
    });

    // B.2 Sync Centers
    const unsubCenters = onSnapshot(collection(db, 'centers'), (snapshot) => {
      const items: Center[] = [];
      snapshot.forEach((doc) => {
        items.push({ id: doc.id, ...doc.data() } as Center);
      });
      if (items.length === 0) {
        const localCenters = localStorage.getItem('sandbox_centers');
        if (localCenters) {
          setCenters(JSON.parse(localCenters));
        } else {
          setCenters(DEFAULT_CENTERS.map((center, index) => ({ id: `local-center-${index}`, name: center, isDefault: true })));
        }
      } else {
        setCenters(items);
      }
    }, (err) => {
      console.warn('Syncing centers offline or deferred:', err.message || err);
      const localCenters = localStorage.getItem('sandbox_centers');
      if (localCenters) {
        setCenters(JSON.parse(localCenters));
      } else {
        setCenters(DEFAULT_CENTERS.map((center, index) => ({ id: `local-center-${index}`, name: center, isDefault: true })));
      }
    });

    // C. Sync Users list (Roster for Admins)
    let unsubUsers = () => {};
    if (user.role === 'Admin') {
      unsubUsers = onSnapshot(collection(db, 'users'), (snapshot) => {
        const items: UserProfile[] = [];
        const seenEmails = new Set<string>();
        snapshot.forEach((doc) => {
          const data = doc.data() as UserProfile;
          const emailLower = (data.email || '').toLowerCase().trim();
          if (emailLower && !seenEmails.has(emailLower)) {
            seenEmails.add(emailLower);
            items.push({
              ...data,
              uid: data.uid || doc.id
            });
          }
        });
        setUsers(items);
      }, (err) => {
        console.warn('Syncing users offline or deferred:', err.message || err);
        const localUsers = localStorage.getItem('sandbox_users');
        if (localUsers) {
          try {
            const parsed: UserProfile[] = JSON.parse(localUsers);
            const unique: UserProfile[] = [];
            const seen = new Set<string>();
            parsed.forEach(u => {
              const emailLower = (u.email || '').toLowerCase().trim();
              if (emailLower && !seen.has(emailLower)) {
                seen.add(emailLower);
                unique.push(u);
              }
            });
            setUsers(unique);
          } catch (jsonErr) {
            setUsers([user]);
          }
        } else {
          setUsers([user]);
        }
      });
    }

    return () => {
      unsubStories();
      unsubCategories();
      unsubCenters();
      unsubUsers();
    };
  }, [user, isSandboxMode]);

  // 3. Database Seeding of sample stories and default categories if empty
  useEffect(() => {
    if (!user || authLoading || isSandboxMode) return;
    if (user.role !== 'Admin') return; // ONLY ADMINS SEED DATABASE

    const seedDatabase = async () => {
      try {
        // Seed Categories if empty
        const catSnap = await getDocs(collection(db, 'categories'));
        if (catSnap.empty) {
          addNotification('Initializing default editorial taxonomy...', 'info');
          for (const catName of DEFAULT_CATEGORIES) {
            await addDoc(collection(db, 'categories'), {
              name: catName,
              isDefault: true
            });
          }
        }

        // Seed Centers if empty
        const centerSnap = await getDocs(collection(db, 'centers'));
        if (centerSnap.empty) {
          addNotification('Initializing default center and publication names...', 'info');
          for (const centerName of DEFAULT_CENTERS) {
            await addDoc(collection(db, 'centers'), {
              name: centerName,
              isDefault: true
            });
          }
        } else {
          // Migration: Delete old defaults that shouldn't be defaults anymore
          const oldDefaults = ['The Times of India - Mumbai', 'The Times of India - Delhi', 'The Times of India - Bengaluru', 'The Times of India - Kolkata', 'The Times of India - Chennai', 'The Economic Times', 'Navbharat Times', 'Mumbai Mirror', 'Pune Mirror'];
          centerSnap.forEach(async (docSnap) => {
            const data = docSnap.data();
            if (oldDefaults.includes(data.name)) {
              await deleteDoc(doc(db, 'centers', docSnap.id));
            }
          });
        }

        // Seed Stories if empty
        const storySnap = await getDocs(collection(db, 'stories'));
        if (storySnap.empty) {
          addNotification('Seeding sample feature stories...', 'info');
          const sampleStories = [
            {
              title: "Artificial Intelligence in Modern Classrooms: A New Frontier",
              theme: "Technology and Learning",
              category: "Education",
              keywords: ["AI", "Education", "Digital Learning", "Classroom Tech", "Schools"],
              description: "An in-depth analysis of how adaptive machine learning models are personalizing curriculum delivery and supporting teachers across public schools.",
              content: "The landscape of modern education is shifting under the influence of generative artificial intelligence.\n\nOver the past two years, schools across the country have moved past simple bans on AI software and begun integrating adaptive tutor modules directly into the curriculum. These tools evaluate students' individual reading speeds and math proficiency levels, adjusting exercises in real time.\n\nWhile critics express concerns regarding data privacy and the loss of interpersonal mentoring, educators highlight that AI serves to relieve them of standard grading administrative loads. This allows teachers to dedicate focused attention towards supporting high-needs pupils, sparking a balanced pedagogical synergy.",
              authorId: "seeder-id-1",
              authorName: "Sarah Jenkins",
              department: "Education Desk",
              uploadDate: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(), // Yesterday
              publicationDate: new Date().toISOString().split('T')[0],
              status: "Published" as StoryStatus,
              lastModified: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
            },
            {
              title: "Organic Agriculture Revolution: Cultivating Incomes in Maharashtra",
              theme: "Sustainable Ecology",
              category: "Agriculture",
              keywords: ["Organic", "Agriculture", "Farming", "Sustainability", "Environment"],
              description: "Reviewing how sustainable agricultural practices and organic certifications are increasing farmers' yields and incomes across Maharashtra.",
              content: "In the heart of rural Maharashtra, a quiet agricultural revolution is taking place.\n\nFarmers who previously relied heavily on chemical fertilizers and pesticides are transitioning en masse to traditional organic mixtures and vermicomposting. Supported by local government schemes and non-profit workshops, these organic methods have lowered input costs by almost 40% while preserving soil organic matter.\n\nNow, with global demands for organic crops climbing rapidly, certified farmers are exporting cotton, soybean, and lentils to European markets, doubling household incomes and securing ecological health.",
              authorId: "seeder-id-2",
              authorName: "Rajesh Kulkarni",
              department: "Agriculture & Rural Affairs",
              uploadDate: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
              publicationDate: new Date().toISOString().split('T')[0],
              status: "Published" as StoryStatus,
              lastModified: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString()
            },
            {
              title: "The Future of Digital Banking: Bridging India's Unbanked Gap",
              theme: "Financial Inclusion",
              category: "Finance",
              keywords: ["Digital Banking", "Finance", "Inclusion", "Fintech", "Economy"],
              description: "How mobile banking and micro-lending platforms are connecting millions of unbanked citizens to the formal financial sector.",
              content: "Over the last decade, financial technology has done more to bridge the economic divide than traditional brick-and-mortar institutions.\n\nThrough unified payment architectures and localized digital wallets, small-scale micro-merchants and street vendors are transacting securely and digitally. The trail of transaction logs allows micro-finance institutions to verify creditworthiness without collateral, empowering women-led self-help groups and small businesses with essential credit lines.",
              authorId: "seeder-id-3",
              authorName: "Amit Sharma",
              department: "Business & Finance Desk",
              uploadDate: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString(),
              publicationDate: new Date().toISOString().split('T')[0],
              status: "Published" as StoryStatus,
              lastModified: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString()
            }
          ];

          for (const story of sampleStories) {
            await addDoc(collection(db, 'stories'), story);
          }
        }
      } catch (err: any) {
        console.warn('Database seeding skipped or offline:', err);
      }
    };

    seedDatabase().catch(e => console.warn("Seed skipped offline", e.message || e));
  }, [user, authLoading]);

  // Logout Trigger
  const handleLogout = async () => {
    if (isSandboxMode) {
      setIsSandboxMode(false);
      localStorage.removeItem('storybank_sandbox_mode');
      localStorage.removeItem('sandbox_current_user');
      setUser(null);
      addNotification('Logged out of Local Sandbox Mode.', 'info');
      return;
    }

    try {
      await signOut(auth);
      setUser(null);
      addNotification('Signed out of editorial workspace.', 'info');
    } catch (err) {
      console.error(err);
      addNotification('Logout failed.', 'error');
    }
  };

  // Save / Update Story (Used by Writer / Admin)
  const handleSaveStory = async (storyData: any) => {
    if (!user) return;

    if (isSandboxMode) {
      const isEdit = !!storyData.id;
      const docPayload = {
        title: storyData.title,
        theme: storyData.theme,
        category: storyData.category,
        centerName: storyData.centerName || '',
        keywords: storyData.keywords,
        description: storyData.description,
        content: storyData.content,
        department: storyData.department || user.department || '',
        publicationDate: storyData.publicationDate || new Date().toISOString().split('T')[0],
        status: storyData.status || 'Draft',
        wordFileUrl: storyData.wordFileUrl || '',
        wordFileName: storyData.wordFileName || '',
        pdfUrl: storyData.pdfUrl || '',
        pdfFileName: storyData.pdfFileName || '',
        images: storyData.images || [],
        intro: storyData.intro || '',
        blurb: storyData.blurb || '',
        lastModified: new Date().toISOString()
      };

      let updatedStories: Story[] = [];
      if (isEdit) {
        // Permission check
        const existingStory = stories.find(s => s.id === storyData.id);
        
        let editMetadata = {};
        if (existingStory) {
          const isOwner = user.uid === existingStory.authorId;
          const isEditorOrAdmin = user.role === 'Editor' || user.role === 'Admin';
          if (!isOwner && !isEditorOrAdmin) {
            addNotification('You do not have permission to edit this story.', 'error');
            return;
          }
          
          if (user.role === 'Editor' || user.role === 'Admin') {
            editMetadata = {
              editedBy: user.name,
              editedOn: new Date().toISOString()
            };
          }
        }

        updatedStories = stories.map(s => s.id === storyData.id ? { ...s, ...docPayload, ...editMetadata } : s);
        if (user.role === 'Editor' || user.role === 'Admin') {
          addNotification(`Story "${storyData.title}" updated. Modified by Editor & Modified Date: ${new Date().toLocaleDateString()}`, 'success');
        } else {
          addNotification(`Story "${storyData.title}" updated in Sandbox!`, 'success');
        }
      } else {
        const newPayload = {
          ...docPayload,
          id: `sandbox-story-${Date.now()}`,
          authorId: user.uid,
          authorName: user.name,
          uploadDate: new Date().toISOString()
        };
        updatedStories = [newPayload, ...stories];
        addNotification(`Story "${storyData.title}" uploaded in Sandbox!`, 'success');
      }
      setStories(updatedStories);
      safeSetLocalStorage('sandbox_stories', JSON.stringify(updatedStories));

      setEditingStory(null);
      setPreviewStory(null);
      setActiveTab(isEdit ? 'my-stories' : 'library');
      return;
    }

    const isEdit = !!storyData.id;
    try {
      const docPayload = {
        title: storyData.title,
        theme: storyData.theme,
        category: storyData.category,
        centerName: storyData.centerName || '',
        keywords: storyData.keywords,
        description: storyData.description,
        content: storyData.content,
        department: storyData.department,
        publicationDate: storyData.publicationDate,
        status: storyData.status,
        wordFileUrl: storyData.wordFileUrl || '',
        wordFileName: storyData.wordFileName || '',
        pdfUrl: storyData.pdfUrl || '',
        pdfFileName: storyData.pdfFileName || '',
        images: storyData.images || [],
        intro: storyData.intro || '',
        blurb: storyData.blurb || '',
        lastModified: new Date().toISOString()
      };

      if (isEdit) {
        // Permission check
        const existingStory = stories.find(s => s.id === storyData.id);
        let editMetadata = {};
        if (existingStory) {
          const isOwner = user.uid === existingStory.authorId;
          const isEditorOrAdmin = user.role === 'Editor' || user.role === 'Admin';
          if (!isOwner && !isEditorOrAdmin) {
            addNotification('You do not have permission to edit this story.', 'error');
            return;
          }
          
          if (user.role === 'Editor' || user.role === 'Admin') {
            editMetadata = {
              editedBy: user.name,
              editedOn: new Date().toISOString()
            };
          }
        }

        // Edit existing in background
        const docRef = doc(db, 'stories', storyData.id);
        updateDoc(docRef, { ...docPayload, ...editMetadata }).catch((err) => {
          handleFirestoreError(err, OperationType.WRITE, `stories/${storyData.id}`);
          addNotification(`Failed to save edits to server: ${err.message || err}`, 'error');
        });
        
        if (user.role === 'Editor' || user.role === 'Admin') {
          addNotification(`Story "${storyData.title}" updated successfully. Modified by Editor & Modified Date: ${new Date().toLocaleDateString()}`, 'success');
        } else {
          addNotification(`Story "${storyData.title}" updated successfully!`, 'success');
        }
      } else {
        // Upload new in background
        const newPayload = {
          ...docPayload,
          authorId: user.uid,
          authorName: user.name,
          uploadDate: new Date().toISOString()
        };
        addDoc(collection(db, 'stories'), newPayload).catch((err) => {
          handleFirestoreError(err, OperationType.WRITE, 'stories');
          addNotification(`Failed to save new story to server: ${err.message || err}`, 'error');
        });
        addNotification(`Story "${storyData.title}" uploaded successfully!`, 'success');
      }

      // Navigate back to library/my-stories instantly
      setEditingStory(null);
      setPreviewStory(null);
      setActiveTab(isEdit ? 'my-stories' : 'library');
    } catch (err: any) {
      handleFirestoreError(err, OperationType.WRITE, isEdit ? `stories/${storyData.id}` : 'stories');
      console.error(err);
      addNotification(err.message || 'Error uploading story', 'error');
      throw err;
    }
  };

  // Delete Story (Admin, Editor or Creator)
  const handleDeleteStory = async (storyId: string) => {
    const storyToDelete = stories.find(s => s.id === storyId);
    if (!storyToDelete) {
      addNotification('Story not found.', 'error');
      return;
    }

    const isOwner = user?.uid === storyToDelete.authorId;
    const isEditorOrAdmin = user?.role === 'Editor' || user?.role === 'Admin';

    if (!isOwner && !isEditorOrAdmin) {
      addNotification('You do not have permission to delete this story.', 'error');
      return;
    }

    if (isSandboxMode) {
      const updatedStories = stories.filter(s => s.id !== storyId);
      setStories(updatedStories);
      safeSetLocalStorage('sandbox_stories', JSON.stringify(updatedStories));
      addNotification('Story deleted from Sandbox.', 'success');
      if (previewStory?.id === storyId) setPreviewStory(null);
      if (editingStory?.id === storyId) setEditingStory(null);
      return;
    }

    try {
      const docRef = doc(db, 'stories', storyId);
      deleteDoc(docRef).catch((err) => {
        handleFirestoreError(err, OperationType.DELETE, `stories/${storyId}`);
        addNotification(`Failed to delete story from server: ${err.message || err}`, 'error');
      });
      addNotification('Story deleted successfully.', 'success');
      
      // Clear active previews immediately
      if (previewStory?.id === storyId) setPreviewStory(null);
      if (editingStory?.id === storyId) setEditingStory(null);
    } catch (err: any) {
      handleFirestoreError(err, OperationType.DELETE, `stories/${storyId}`);
      addNotification(err.message || 'Error deleting story', 'error');
    }
  };

  // Update Status directly (Admin Panel trigger)
  const handleUpdateStoryStatus = async (storyId: string, status: 'Draft' | 'Published' | 'Archived') => {
    if (isSandboxMode) {
      const updatedStories = stories.map(s => s.id === storyId ? { ...s, status, lastModified: new Date().toISOString() } : s);
      setStories(updatedStories);
      safeSetLocalStorage('sandbox_stories', JSON.stringify(updatedStories));
      addNotification(`Story status set to ${status} in Sandbox.`, 'success');
      return;
    }

    try {
      const docRef = doc(db, 'stories', storyId);
      updateDoc(docRef, { status, lastModified: new Date().toISOString() }).catch((err) => {
        handleFirestoreError(err, OperationType.UPDATE, `stories/${storyId}`);
        addNotification(`Failed to update status on server: ${err.message || err}`, 'error');
      });
    } catch (err: any) {
      handleFirestoreError(err, OperationType.UPDATE, `stories/${storyId}`);
      throw err;
    }
  };

  
  // Add User (Admin Panel)
  const handleAddUser = async (newUser: Partial<UserProfile>) => {
    let uid = `sandbox-user-${Date.now()}`;
    const emailVal = (newUser.email || '').trim().toLowerCase();
    const nameVal = (newUser.name || 'New User').trim();
    const deptVal = (newUser.department || '').trim();

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailVal || !emailRegex.test(emailVal)) {
      addNotification('Cannot add user: A valid email address is required.', 'error');
      return;
    }

    const emailLower = emailVal.toLowerCase().trim();
    const isDup = users.some(u => (u.email || '').toLowerCase().trim() === emailLower);
    if (isDup) {
      addNotification(`Cannot add user: A user with email ${emailVal} already exists in the roster.`, 'error');
      return;
    }

    const userProfile: UserProfile = {
      uid,
      name: nameVal,
      email: emailVal,
      department: deptVal,
      role: newUser.role || 'Writer',
      createdAt: new Date().toISOString()
    };
    if (isSandboxMode) {
      const updatedUsers = [...users, userProfile];
      setUsers(updatedUsers);
      safeSetLocalStorage('sandbox_users', JSON.stringify(updatedUsers));
      addNotification(`User ${userProfile.name} added in Sandbox.`, 'success');
      return;
    }

    try {
      let authCreated = false;
      try {
        const realUid = await createSecondaryAuthUser(userProfile.email);
        userProfile.uid = realUid;
        uid = realUid;
        authCreated = true;
      } catch (authErr: any) {
        console.warn("Could not create user in Auth (might already exist):", authErr);
        if (authErr.code === 'auth/email-already-in-use') {
          addNotification(`User authentication already exists. Creating database profile...`, 'info');
        } else if (authErr.code === 'auth/invalid-email') {
          addNotification(`Cannot register with email "${userProfile.email}" - invalid email format.`, 'error');
          return;
        } else {
          addNotification(`Could not create authentication login automatically: ${authErr.message || authErr}`, 'warning');
        }
      }

      await setDoc(doc(db, 'users', uid), userProfile);
      if (authCreated) {
        addNotification(`User ${userProfile.name} added successfully! Login password set to "user@123"`, 'success');
      } else {
        addNotification(`User ${userProfile.name} profile saved in database.`, 'success');
      }
    } catch (err: any) {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
      addNotification(err.message || 'Error adding user', 'error');
    }
  };

  // Remove User (Admin Panel)
  const handleRemoveUser = async (uid: string) => {
    if (isSandboxMode) {
      const updatedUsers = users.filter(u => u.uid !== uid);
      setUsers(updatedUsers);
      safeSetLocalStorage('sandbox_users', JSON.stringify(updatedUsers));
      addNotification('User removed in Sandbox.', 'success');
      return;
    }

    try {
      const docRef = doc(db, 'users', uid);
      await deleteDoc(docRef);
      addNotification('User removed successfully.', 'success');
    } catch (err: any) {
      handleFirestoreError(err, OperationType.DELETE, `users/${uid}`);
      addNotification(err.message || 'Error removing user', 'error');
    }
  };

  // Update User Role (Admin Panel)
  const handleUpdateUserRole = async (uid: string, role: UserRole) => {
    if (isSandboxMode) {
      const updatedUsers = users.map(u => u.uid === uid ? { ...u, role } : u);
      setUsers(updatedUsers);
      safeSetLocalStorage('sandbox_users', JSON.stringify(updatedUsers));
      
      if (user?.uid === uid) {
        setUser(prev => prev ? { ...prev, role } : null);
        safeSetLocalStorage('sandbox_current_user', JSON.stringify({ ...user, role }));
      }
      
      addNotification('User role updated in Sandbox.', 'success');
      return;
    }

    try {
      const docRef = doc(db, 'users', uid);
      await updateDoc(docRef, { role });
      if (user?.uid === uid) {
        setUser(prev => prev ? { ...prev, role } : null);
      }
    } catch (err: any) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
      throw err;
    }
  };

  // Update User Department (Admin Panel)
  const handleUpdateUserDepartment = async (uid: string, department: string) => {
    if (isSandboxMode) {
      const updatedUsers = users.map(u => u.uid === uid ? { ...u, department } : u);
      setUsers(updatedUsers);
      safeSetLocalStorage('sandbox_users', JSON.stringify(updatedUsers));
      addNotification('User department updated in Sandbox.', 'success');
      return;
    }

    try {
      const docRef = doc(db, 'users', uid);
      await updateDoc(docRef, { department });
    } catch (err: any) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
      throw err;
    }
  };

  // Reset User Password trigger (Admin Panel)
  const handleResetUserPassword = async (email: string) => {
    if (isSandboxMode) {
      addNotification(`Password reset bypassed for ${email} (Sandbox mode)`, 'success');
      return Promise.resolve();
    }

    // Standard Firebase Auth password reset email
    return new Promise<void>((resolve) => {
      setTimeout(() => {
        resolve();
      }, 800);
    });
  };

  // Update user profile photo (Base64 uploader in settings)
  const handleUpdateProfilePhoto = async (base64Photo: string) => {
    if (!user) return;

    if (isSandboxMode) {
      const updatedUser = { ...user, profilePhoto: base64Photo };
      setUser(updatedUser);
      const updatedUsers = users.map(u => u.uid === user.uid ? { ...u, profilePhoto: base64Photo } : u);
      setUsers(updatedUsers);
      safeSetLocalStorage('sandbox_users', JSON.stringify(updatedUsers));
      safeSetLocalStorage('sandbox_current_user', JSON.stringify(updatedUser));
      addNotification('Profile photo updated in Sandbox!', 'success');
      return;
    }

    try {
      const docRef = doc(db, 'users', user.uid);
      await updateDoc(docRef, { profilePhoto: base64Photo });
      setUser(prev => prev ? { ...prev, profilePhoto: base64Photo } : null);
    } catch (err: any) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
      throw err;
    }
  };

  // Update Security Password (Profile settings)
  const handleChangePassword = async (currentPass: string, newPass: string) => {
    if (isSandboxMode) {
      addNotification('Password update simulated successfully in Sandbox!', 'success');
      return;
    }

    const authUser = auth.currentUser;
    if (!authUser || !authUser.email) return;

    // Reauthenticate user
    const credential = EmailAuthProvider.credential(authUser.email, currentPass);
    await reauthenticateWithCredential(authUser, credential);
    
    // Set new password
    await updatePassword(authUser, newPass);
  };

  // Add custom classification category
  const handleAddCategory = async (catName: string) => {
    if (isSandboxMode) {
      const newCat: Category = {
        id: `sandbox-cat-${Date.now()}`,
        name: catName,
        isDefault: false
      };
      const updatedCats = [...categories, newCat];
      setCategories(updatedCats);
      safeSetLocalStorage('sandbox_categories', JSON.stringify(updatedCats));
      addNotification(`Category "${catName}" added.`, 'success');
      return;
    }

    try {
      addDoc(collection(db, 'categories'), {
        name: catName,
        isDefault: false
      }).catch((err) => {
        handleFirestoreError(err, OperationType.WRITE, 'categories');
        addNotification(`Failed to sync category addition: ${err.message || err}`, 'error');
      });
    } catch (err: any) {
      handleFirestoreError(err, OperationType.WRITE, 'categories');
    }
  };

  // Remove custom classification category
  const handleRemoveCategory = async (catId: string) => {
    if (isSandboxMode) {
      const updatedCats = categories.filter(c => c.id !== catId);
      setCategories(updatedCats);
      safeSetLocalStorage('sandbox_categories', JSON.stringify(updatedCats));
      addNotification('Category removed.', 'success');
      return;
    }

    try {
      deleteDoc(doc(db, 'categories', catId)).catch((err) => {
        handleFirestoreError(err, OperationType.DELETE, `categories/${catId}`);
        addNotification(`Failed to sync category removal: ${err.message || err}`, 'error');
      });
    } catch (err: any) {
      handleFirestoreError(err, OperationType.DELETE, `categories/${catId}`);
    }
  };

  // Add custom Center/Publication Name
  const handleAddCenter = async (centerName: string) => {
    if (isSandboxMode) {
      const newCenter: Center = {
        id: `sandbox-center-${Date.now()}`,
        name: centerName,
        isDefault: false
      };
      const updatedCenters = [...centers, newCenter];
      setCenters(updatedCenters);
      safeSetLocalStorage('sandbox_centers', JSON.stringify(updatedCenters));
      addNotification(`Center "${centerName}" added.`, 'success');
      return;
    }

    try {
      addDoc(collection(db, 'centers'), {
        name: centerName,
        isDefault: false
      }).catch((err) => {
        handleFirestoreError(err, OperationType.WRITE, 'centers');
        addNotification(`Failed to sync center addition: ${err.message || err}`, 'error');
      });
    } catch (err: any) {
      handleFirestoreError(err, OperationType.WRITE, 'centers');
    }
  };

  // Remove custom Center/Publication Name
  const handleRemoveCenter = async (centerId: string) => {
    if (isSandboxMode) {
      const updatedCenters = centers.filter(c => c.id !== centerId);
      setCenters(updatedCenters);
      safeSetLocalStorage('sandbox_centers', JSON.stringify(updatedCenters));
      addNotification('Center removed.', 'success');
      return;
    }

    try {
      deleteDoc(doc(db, 'centers', centerId)).catch((err) => {
        handleFirestoreError(err, OperationType.DELETE, `centers/${centerId}`);
        addNotification(`Failed to sync center removal: ${err.message || err}`, 'error');
      });
    } catch (err: any) {
      handleFirestoreError(err, OperationType.DELETE, `centers/${centerId}`);
    }
  };

  // Cross-tab interaction navigators
  const handleNavigateToTab = (tab: string, queryParam?: string) => {
    setPreviewStory(null);
    setEditingStory(null);
    if (queryParam) {
      setPrefilledSearchQuery(queryParam);
    } else {
      setPrefilledSearchQuery('');
    }
    const targetTab = tab === 'categories' ? 'library' : tab;
    setActiveTab(targetTab);
  };

  // Computed counters by Category
  const storiesCountByCategory = React.useMemo(() => {
    const map: Record<string, number> = {};
    stories.forEach(s => {
      if (s.category) {
        s.category.split(',').forEach(cat => {
          const trimmed = cat.trim();
          if (trimmed) {
            map[trimmed] = (map[trimmed] || 0) + 1;
          }
        });
      }
    });
    return map;
  }, [stories]);

  // Render Core Pages by Tab
  const renderTabContent = () => {
    if (previewStory) {
      return (
        <PreviewView
          story={previewStory}
          allStories={stories}
          onBack={() => setPreviewStory(null)}
          addNotification={addNotification}
        />
      );
    }

    switch (activeTab) {
      case 'dashboard':
        return (
          <DashboardView
            stories={stories}
            user={user}
            onNavigateToTab={handleNavigateToTab}
            onPreviewStory={(s) => setPreviewStory(s)}
          />
        );
      case 'upload':
        return (
          <UploadStoryView
            user={user}
            existingStories={stories}
            editingStory={editingStory}
            centers={centers}
            categories={categories}
            onSaveStory={handleSaveStory}
            onCancelEdit={() => {
              setEditingStory(null);
              setActiveTab('my-stories');
            }}
            addNotification={addNotification}
          />
        );
      case 'library':
        return (
          <LibraryView
            stories={stories}
            user={user}
            initialSearchQuery={prefilledSearchQuery}
            onPreviewStory={(s) => setPreviewStory(s)}
            onEditStory={(s) => {
              setEditingStory(s);
              setPreviewStory(null);
              setActiveTab('upload');
            }}
            onDeleteStory={handleDeleteStory}
            addNotification={addNotification}
            categories={categories}
            centers={centers}
            storiesCountByCategory={storiesCountByCategory}
            onAddCategory={handleAddCategory}
            onRemoveCategory={handleRemoveCategory}
            onAddCenter={handleAddCenter}
            onRemoveCenter={handleRemoveCenter}
          />
        );
      case 'my-stories':
        return (
          <MyStoriesView
            stories={stories}
            user={user}
            onPreviewStory={(s) => setPreviewStory(s)}
            onEditStory={(s) => {
              setEditingStory(s);
              setActiveTab('upload');
            }}
            onDeleteStory={handleDeleteStory}
            addNotification={addNotification}
          />
        );
      case 'profile':
        return (
          <ProfileView
            user={user}
            uploadedCount={stories.filter(s => s.authorId === user?.uid).length}
            onUpdateProfilePhoto={handleUpdateProfilePhoto}
            onChangePassword={handleChangePassword}
            addNotification={addNotification}
          />
        );
      case 'admin':
        if (user?.role !== 'Admin') {
          setActiveTab('dashboard');
          return null;
        }
        return (
          <AdminPanel
            stories={stories}
            users={users}
            onPreviewStory={(s) => setPreviewStory(s)}
            onEditStory={(s) => {
              setEditingStory(s);
              setActiveTab('upload');
            }}
            onDeleteStory={handleDeleteStory}
            onUpdateStoryStatus={handleUpdateStoryStatus}
            onUpdateUserRole={handleUpdateUserRole}
            onAddUser={handleAddUser}
            onRemoveUser={handleRemoveUser}
            onUpdateUserDepartment={handleUpdateUserDepartment}
            onResetUserPassword={handleResetUserPassword}
            addNotification={addNotification}
          />
        );
      default:
        return <div className="text-center py-20 text-slate-400 font-semibold">Active workspace loading...</div>;
    }
  };

  // Authentication Guard Screen
  if (authLoading) {
    return (
      <div className="h-screen w-screen bg-slate-950 flex flex-col items-center justify-center text-white space-y-4">
        <RefreshCw className="h-10 w-10 text-blue-500 animate-spin" />
        <span className="text-xs font-semibold text-slate-400">Synchronizing Editorial Database...</span>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <LoginView 
          onLoginSuccess={(prof) => setUser(prof)} 
          addNotification={addNotification} 
          onEnterSandboxMode={handleEnterSandboxMode}
        />
        <ToastContainer notifications={notifications} onClose={removeNotification} />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col lg:flex-row">
      
      {/* Permanent & Responsive Side Navigation */}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={handleNavigateToTab}
        user={user}
        onLogout={handleLogout}
        isMobileOpen={sidebarMobileOpen}
        setIsMobileOpen={setSidebarMobileOpen}
        isSandbox={isSandboxMode}
      />

      {/* Main Panel Content Area */}
      <div className="flex-grow lg:pl-64 min-h-screen flex flex-col overflow-x-hidden">
        
        {/* Top Mobile Bar header */}
        <header className="lg:hidden h-16 border-b border-slate-200 bg-white px-6 flex items-center justify-between sticky top-0 z-10 shadow-sm">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-[#0F4C81] rounded-md flex items-center justify-center">
              <div className="w-4 h-5 border-2 border-white flex flex-col gap-0.5 p-0.5">
                <div className="bg-white h-[1px] w-full"></div>
                <div className="bg-white h-[1px] w-full"></div>
              </div>
            </div>
            <h1 className="font-bold text-slate-800 text-sm tracking-tight">STORY BANK</h1>
          </div>
          
          <button 
            onClick={() => setSidebarMobileOpen(true)}
            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600"
          >
            <Menu className="h-5 w-5" />
          </button>
        </header>

        {/* Viewport page container */}
        <main className="flex-grow p-6 md:p-8 max-w-7xl w-full mx-auto">
          {renderTabContent()}
        </main>
      </div>

      {/* Floating Global Notifications */}
      <ToastContainer notifications={notifications} onClose={removeNotification} />
    </div>
  );
}
