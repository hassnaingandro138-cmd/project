import React, { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import AIAssistantPanel from './components/AIAssistantPanel';
import DashboardHome from './components/DashboardHome';
import FloatingAssistant from './components/FloatingAssistant';
import Image3DPreview from './components/Image3DPreview';
import LibraryPanel from './components/LibraryPanel';
import PixelmindHero3D from './components/PixelmindHero3D';
import PromptResultsPanel from './components/PromptResultsPanel';
import StudioSidebar from './components/StudioSidebar';
import StudioTopBar from './components/StudioTopBar';
import type {
  AppNotification,
  AppSettings,
  FocusMode,
  ImageToPromptOptions,
  LibraryItem,
  NavSection,
  ProjectCollection,
  PromptAnalysis,
  ProvidersStatusResponse,
  StoryboardProduction,
  UploadedImageInfo,
} from './types';
import { createThumbnailDataUrl, processImageFile } from './utils/imageHelpers';
import {
  clearAllLibraryItems,
  deleteLibraryItemById,
  deleteProjectById,
  getAllLibraryItems,
  getAllProjects,
  loadIntroCompleted,
  loadSettings,
  putLibraryItem,
  putProject,
  resolveEffectiveQuality,
  saveIntroCompleted,
  saveSettings,
} from './utils/storage';

// Lazy-load heavier 3D & creative modules to keep initial load fast on 8GB RAM / integrated GPUs
const CinematicIntro3D = lazy(() => import('./components/CinematicIntro3D'));
const StudioLab3D = lazy(() => import('./components/StudioLab3D'));
const ImageGeneratorPanel = lazy(() => import('./components/ImageGeneratorPanel'));
const StoryboardStudioPanel = lazy(() => import('./components/StoryboardStudioPanel'));
const VideoGeneratorPanel = lazy(() => import('./components/VideoGeneratorPanel'));
const VideoEditorPanel = lazy(() => import('./components/VideoEditorPanel'));
const ImageEditorPanel = lazy(() => import('./components/ImageEditorPanel'));
const PromptStudioPanel = lazy(() => import('./components/PromptStudioPanel'));
const SettingsPanel = lazy(() => import('./components/SettingsPanel'));

function LazyFallback({ label = 'Loading studio module...' }: { label?: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white/80 dark:bg-[#0b1022]/80 p-10 text-center">
      <div className="mx-auto mb-3 w-8 h-8 rounded-full border-2 border-cyan-500 border-t-transparent animate-spin" />
      <p className="text-sm text-slate-600 dark:text-slate-300 font-medium">{label}</p>
    </div>
  );
}

export default function App() {
  const [firstVisitIntroActive, setFirstVisitIntroActive] = useState<boolean>(
    () => !loadIntroCompleted()
  );
  const [devPreviewIntroActive, setDevPreviewIntroActive] = useState<boolean>(false);
  const isDevMode = import.meta.env.DEV && import.meta.env.MODE !== 'production';
  const showIntro = firstVisitIntroActive || (isDevMode && devPreviewIntroActive);

  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [showFullLanding, setShowFullLanding] = useState<boolean>(true);
  const [hoveredLabStation, setHoveredLabStation] = useState<{
    id: NavSection;
    label: string;
  } | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [providers, setProviders] = useState<ProvidersStatusResponse | null>(null);

  const [libraryItems, setLibraryItems] = useState<LibraryItem[]>([]);
  const [projects, setProjects] = useState<ProjectCollection[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([
    {
      id: 'init-ready',
      title: 'PIXELMIND Studio Online',
      detail: 'Vision analyzer, Image & Video Studio, Storyboard Director, and FFmpeg Editor are ready.',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      read: false,
    },
  ]);

  // Image-to-Prompt workspace state (supports multi-image queue)
  const [imageQueue, setImageQueue] = useState<UploadedImageInfo[]>([]);
  const [activeImageId, setActiveImageId] = useState<string | null>(null);
  const [analysesByImageId, setAnalysesByImageId] = useState<Record<string, PromptAnalysis>>({});
  const [savedLibraryIdByImageId, setSavedLibraryIdByImageId] = useState<Record<string, string>>({});

  const [focusMode, setFocusMode] = useState<FocusMode>('balanced');
  const [promptOptions, setPromptOptions] = useState<ImageToPromptOptions>(() => ({
    language: settings.language || 'English',
    promptLength: 'standard',
    realismLevel: 'photorealistic',
    photographyStyle: 'Auto-detect from image',
    artisticStyle: 'Auto-detect from image',
    cameraPreference: 'Auto-detect from image',
    lightingPreference: 'Auto-detect from image',
  }));

  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [analysisPhase, setAnalysisPhase] = useState<
    'idle' | 'preparing' | 'requesting' | 'saving' | 'completed'
  >('idle');
  const [analysisStage, setAnalysisStage] = useState('');
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  // Cross-studio handoffs
  const [imageGenSeedPrompt, setImageGenSeedPrompt] = useState('');
  const [imageGenSeedNegative, setImageGenSeedNegative] = useState('');
  const [videoSeedReference, setVideoSeedReference] = useState<{
    dataUrl: string;
    mimeType: string;
    name: string;
    prompt?: string;
  } | null>(null);
  const [videoSeedProduction, setVideoSeedProduction] = useState<StoryboardProduction | null>(null);
  const [editorSeedProduction, setEditorSeedProduction] = useState<StoryboardProduction | null>(null);

  const effectiveQuality = useMemo(
    () => resolveEffectiveQuality(settings.performanceMode),
    [settings.performanceMode]
  );

  const pushNotification = useCallback((title: string, detail: string) => {
    setNotifications((prev) => [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title,
        detail,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        read: false,
      },
      ...prev.slice(0, 14),
    ]);
  }, []);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', settings.theme === 'dark');
    saveSettings(settings);
  }, [settings]);

  const refreshProviders = useCallback(async () => {
    try {
      const res = await fetch('/api/providers');
      if (res.ok) {
        const data: ProvidersStatusResponse = await res.json();
        setProviders(data);
      }
    } catch {
      // Ignore transient network check errors
    }
  }, []);

  useEffect(() => {
    refreshProviders();
  }, [refreshProviders]);

  useEffect(() => {
    let active = true;
    Promise.all([getAllLibraryItems(), getAllProjects()])
      .then(([items, proj]) => {
        if (!active) return;
        setLibraryItems(items);
        setProjects(proj);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleIntroComplete = useCallback(() => {
    if (firstVisitIntroActive) {
      saveIntroCompleted(true);
      setFirstVisitIntroActive(false);
    }
    setDevPreviewIntroActive(false);
    setActiveSection('dashboard');
  }, [firstVisitIntroActive]);

  const handleDevPreviewIntro = useCallback(() => {
    if (!import.meta.env.DEV || import.meta.env.MODE === 'production') return;
    setDevPreviewIntroActive(true);
  }, []);

  const handleUpdateSettings = useCallback((next: AppSettings) => {
    setSettings(next);
    setPromptOptions((prev) => ({ ...prev, language: next.language }));
  }, []);

  // Library & Project CRUD
  const handleSaveToLibrary = useCallback(
    async (item: LibraryItem) => {
      await putLibraryItem(item);
      const updated = await getAllLibraryItems();
      setLibraryItems(updated);
      pushNotification('Saved to Library', item.title);
    },
    [pushNotification]
  );

  const handleToggleFavorite = useCallback(async (id: string) => {
    setLibraryItems((prev) => {
      const target = prev.find((i) => i.id === id);
      if (!target) return prev;
      const nextItem = { ...target, isFavorite: !target.isFavorite };
      putLibraryItem(nextItem).catch(() => {});
      return prev.map((i) => (i.id === id ? nextItem : i));
    });
  }, []);

  const handleDeleteLibraryItem = useCallback(async (id: string) => {
    await deleteLibraryItemById(id);
    setLibraryItems((prev) => prev.filter((i) => i.id !== id));
  }, []);

  const handleClearAllHistory = useCallback(async () => {
    await clearAllLibraryItems(true);
    const updated = await getAllLibraryItems();
    setLibraryItems(updated);
    pushNotification('History Cleared', 'Non-favorite entries removed from local IndexedDB.');
  }, [pushNotification]);

  const handleAssignProject = useCallback(async (itemId: string, projectName: string) => {
    const updatedList = await getAllLibraryItems();
    const target = updatedList.find((i) => i.id === itemId);
    if (!target) return;
    const nextItem: LibraryItem = {
      ...target,
      projectTag: projectName || undefined,
    };
    await putLibraryItem(nextItem);
    const refreshed = await getAllLibraryItems();
    setLibraryItems(refreshed);
  }, []);

  const handleCreateProject = useCallback(
    async (name: string, description: string) => {
      const now = new Date().toISOString();
      const project: ProjectCollection = {
        id: `proj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name,
        description,
        createdAt: now,
        updatedAt: now,
        itemIds: [],
      };
      await putProject(project);
      const all = await getAllProjects();
      setProjects(all);
      pushNotification('Project Created', name);
    },
    [pushNotification]
  );

  const handleDeleteProject = useCallback(async (projectId: string) => {
    await deleteProjectById(projectId);
    const all = await getAllProjects();
    setProjects(all);
  }, []);

  const activeImage = useMemo(
    () => imageQueue.find((img) => img.id === activeImageId) ?? imageQueue[0] ?? null,
    [imageQueue, activeImageId]
  );

  const activeAnalysis = activeImage ? analysesByImageId[activeImage.id] ?? null : null;
  const activeLibraryItemId = activeImage ? savedLibraryIdByImageId[activeImage.id] : undefined;
  const isActiveFavorite = useMemo(() => {
    if (!activeLibraryItemId) return false;
    return Boolean(libraryItems.find((i) => i.id === activeLibraryItemId)?.isFavorite);
  }, [activeLibraryItemId, libraryItems]);

  const runAnalysisForImage = useCallback(
    async (targetImg: UploadedImageInfo, variation = false) => {
      if (isAnalyzing) return;
      setIsAnalyzing(true);
      setAnalysisError(null);
      setAnalysisPhase('preparing');
      setAnalysisStage('Preparing uploaded image for Gemini Vision...');

      try {
        setAnalysisPhase('requesting');
        setAnalysisStage('Analyzing image via Gemini Vision API...');

        const res = await fetch('/api/analyze-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: targetImg.base64,
            mimeType: targetImg.mimeType,
            focusMode,
            variation,
            options: promptOptions,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data?.analysis) {
          throw new Error(data?.error || 'Image analysis failed. Please retry.');
        }

        const analysis: PromptAnalysis = data.analysis;
        setAnalysisPhase('saving');
        setAnalysisStage('Saving generated prompts to local library...');
        setAnalysesByImageId((prev) => ({ ...prev, [targetImg.id]: analysis }));

        const thumb = await createThumbnailDataUrl(targetImg.dataUrl);
        const libraryId = `itp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const newItem: LibraryItem = {
          id: libraryId,
          type: 'image-to-prompt',
          title: targetImg.fileName,
          createdAt: new Date().toISOString(),
          isFavorite: false,
          thumbnailDataUrl: thumb || targetImg.dataUrl,
          fullMediaDataUrl: targetImg.dataUrl,
          width: targetImg.width,
          height: targetImg.height,
          focusMode,
          promptText: analysis.detailedPrompt,
          negativePrompt: analysis.negativePrompt,
          analysis,
        };
        await putLibraryItem(newItem);
        const updatedLib = await getAllLibraryItems();
        setLibraryItems(updatedLib);
        setSavedLibraryIdByImageId((prev) => ({ ...prev, [targetImg.id]: libraryId }));
        setAnalysisPhase('completed');
        setAnalysisStage('Analysis complete');
        pushNotification('Prompt Generated', `Analyzed ${targetImg.fileName}`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to analyze image right now.';
        setAnalysisError(msg);
        setAnalysisPhase('idle');
        pushNotification('Analysis Notice', msg);
      } finally {
        setIsAnalyzing(false);
      }
    },
    [focusMode, isAnalyzing, promptOptions, pushNotification]
  );

  const handleFilesSelected = useCallback(async (files: File[]) => {
    setUploadError(null);
    setAnalysisError(null);
    const processed: UploadedImageInfo[] = [];

    for (const file of files.slice(0, 8)) {
      try {
        const info = await processImageFile(file);
        processed.push(info);
      } catch (err) {
        setUploadError(
          err instanceof Error ? err.message : 'Could not load one of the selected images.'
        );
      }
    }

    if (processed.length === 0) return;

    setImageQueue((prev) => [...prev, ...processed].slice(-12));
    setActiveImageId(processed[0].id);
    setAnalysisPhase('idle');
    setAnalysisStage('');
  }, []);

  const handleRemoveImage = useCallback(
    (id: string) => {
      setImageQueue((prev) => {
        const next = prev.filter((item) => item.id !== id);
        if (activeImageId === id) {
          setActiveImageId(next[0]?.id ?? null);
        }
        return next;
      });
      setAnalysesByImageId((prev) => {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      });
      setAnalysisError(null);
    },
    [activeImageId]
  );

  const handleClearWorkspace = useCallback(() => {
    setImageQueue([]);
    setActiveImageId(null);
    setAnalysesByImageId({});
    setSavedLibraryIdByImageId({});
    setAnalysisError(null);
    setUploadError(null);
    setAnalysisPhase('idle');
    setAnalysisStage('');
  }, []);

  const handleEnhanceActivePrompt = useCallback(async () => {
    if (!activeImage || !activeAnalysis || isEnhancing) return;
    setIsEnhancing(true);
    setAnalysisError(null);
    try {
      const res = await fetch('/api/enhance-prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: activeAnalysis.detailedPrompt,
          style: focusMode,
          language: promptOptions.language,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.enhancedPrompt) {
        throw new Error(data?.error || 'Could not enhance prompt.');
      }
      const nextAnalysis: PromptAnalysis = {
        ...activeAnalysis,
        detailedPrompt: data.enhancedPrompt,
        negativePrompt: data.negativePrompt || activeAnalysis.negativePrompt,
      };
      setAnalysesByImageId((prev) => ({ ...prev, [activeImage.id]: nextAnalysis }));

      const linkedId = savedLibraryIdByImageId[activeImage.id];
      if (linkedId) {
        const existing = libraryItems.find((i) => i.id === linkedId);
        if (existing) {
          await putLibraryItem({
            ...existing,
            promptText: nextAnalysis.detailedPrompt,
            negativePrompt: nextAnalysis.negativePrompt,
            analysis: nextAnalysis,
          });
          setLibraryItems(await getAllLibraryItems());
        }
      }
      pushNotification('Prompt Enhanced', activeImage.fileName);
    } catch (err) {
      setAnalysisError(err instanceof Error ? err.message : 'Enhancement failed.');
    } finally {
      setIsEnhancing(false);
    }
  }, [
    activeAnalysis,
    activeImage,
    focusMode,
    isEnhancing,
    libraryItems,
    promptOptions.language,
    pushNotification,
    savedLibraryIdByImageId,
  ]);

  const handleToggleActiveFavorite = useCallback(async () => {
    if (!activeImage || !activeAnalysis) return;
    const existingId = savedLibraryIdByImageId[activeImage.id];
    if (existingId) {
      await handleToggleFavorite(existingId);
    } else {
      const newId = `itp-fav-${Date.now()}`;
      const thumb = await createThumbnailDataUrl(activeImage.dataUrl);
      const item: LibraryItem = {
        id: newId,
        type: 'image-to-prompt',
        title: activeImage.fileName,
        createdAt: new Date().toISOString(),
        isFavorite: true,
        thumbnailDataUrl: thumb || activeImage.dataUrl,
        fullMediaDataUrl: activeImage.dataUrl,
        width: activeImage.width,
        height: activeImage.height,
        focusMode,
        promptText: activeAnalysis.detailedPrompt,
        negativePrompt: activeAnalysis.negativePrompt,
        analysis: activeAnalysis,
      };
      await handleSaveToLibrary(item);
      setSavedLibraryIdByImageId((prev) => ({ ...prev, [activeImage.id]: newId }));
    }
  }, [
    activeAnalysis,
    activeImage,
    focusMode,
    handleSaveToLibrary,
    handleToggleFavorite,
    savedLibraryIdByImageId,
  ]);

  const handleUpdateAnalysis = useCallback(
    (updated: PromptAnalysis) => {
      if (!activeImage) return;
      setAnalysesByImageId((prev) => ({ ...prev, [activeImage.id]: updated }));
    },
    [activeImage]
  );

  const handleApplyAssistantPrompt = useCallback(
    (newPrompt: string) => {
      if (activeImage && activeAnalysis) {
        setAnalysesByImageId((prev) => ({
          ...prev,
          [activeImage.id]: { ...activeAnalysis, detailedPrompt: newPrompt },
        }));
      } else {
        setImageGenSeedPrompt(newPrompt);
        setActiveSection('image-generator');
      }
    },
    [activeAnalysis, activeImage]
  );

  const handleLoadLibraryItem = useCallback((item: LibraryItem) => {
    if (item.type === 'image-to-prompt') {
      const mediaUrl = item.fullMediaDataUrl || item.thumbnailDataUrl || '';
      if (mediaUrl && item.analysis) {
        const restoredImg: UploadedImageInfo = {
          id: `restored-${item.id}`,
          dataUrl: mediaUrl,
          base64: mediaUrl.split(',')[1] || '',
          mimeType: mediaUrl.startsWith('data:image/png') ? 'image/png' : 'image/jpeg',
          fileName: item.title,
          fileSize: mediaUrl.length,
          width: item.width || 1024,
          height: item.height || 1024,
        };
        setImageQueue((prev) => {
          const withoutDup = prev.filter((p) => p.id !== restoredImg.id);
          return [restoredImg, ...withoutDup];
        });
        setActiveImageId(restoredImg.id);
        setAnalysesByImageId((prev) => ({ ...prev, [restoredImg.id]: item.analysis! }));
        setSavedLibraryIdByImageId((prev) => ({ ...prev, [restoredImg.id]: item.id }));
        if (item.focusMode) setFocusMode(item.focusMode);
      }
      setActiveSection('image-to-prompt');
      return;
    }

    if (item.type === 'generated-image' || item.type === 'prompt-studio') {
      if (item.promptText) setImageGenSeedPrompt(item.promptText);
      if (item.negativePrompt) setImageGenSeedNegative(item.negativePrompt);
      setActiveSection(item.type === 'prompt-studio' ? 'prompt-enhancer' : 'image-generator');
      return;
    }

    if (item.type === 'edited-image') {
      setActiveSection('image-editor');
      return;
    }

    if (item.type === 'storyboard' && item.storyboardData) {
      setVideoSeedProduction(item.storyboardData);
      setActiveSection('video-generator');
      return;
    }

    if (item.type === 'generated-video' && item.mediaUrl) {
      setEditorSeedProduction({
        id: `prod-${item.id}`,
        title: item.title,
        idea: item.promptText || item.title,
        format: 'cinematic',
        visualStyle: 'Cinematic Film',
        aspectRatio: '16:9',
        targetDurationSec: 15,
        storyConcept: item.promptText || '',
        characterBible: '',
        locationBible: '',
        musicSuggestion: '',
        voiceoverScript: '',
        exportedVideoUrl: item.mediaUrl,
        scenes: [
          {
            id: `sc-${item.id}`,
            title: item.title,
            prompt: item.promptText || '',
            cameraMovement: 'Slow Dolly In',
            motionIntensity: 'moderate',
            lighting: 'Cinematic',
            transition: 'crossfade',
            durationSec: item.durationSec || 5,
            mediaUrl: item.mediaUrl,
            clipStatus: 'ready',
          },
        ],
        audio: {
          voiceEnabled: false,
          voiceModel: 'gemini-3.8-flash-lite-tts',
          voiceStyle: 'Warm narrator',
          voiceName: 'Kore',
          language: 'en-US',
          voiceScript: '',
          voiceVolume: 1,
          musicEnabled: false,
          musicSource: 'procedural-sfx',
          musicPrompt: '',
          sfxPreset: 'sub-bass-drone',
          musicVolume: 0.35,
        },
        updatedAt: new Date().toISOString(),
      });
      setActiveSection('video-editor');
      return;
    }

    if (item.type === 'video-plan') {
      setActiveSection('video-generator');
    }
  }, []);

  const handleUseLibraryImageForVideo = useCallback((item: LibraryItem) => {
    const media = item.fullMediaDataUrl || item.thumbnailDataUrl;
    if (!media) return;
    const mime = media.match(/^data:([^;]+);/)?.[1] || 'image/png';
    setVideoSeedReference({
      dataUrl: media,
      mimeType: mime,
      name: item.title,
      prompt: item.promptText || '',
    });
    setActiveSection('video-generator');
  }, []);

  const favoritesCount = useMemo(
    () => libraryItems.filter((i) => i.isFavorite).length,
    [libraryItems]
  );

  // Strict 120-second first-visit intro gate
  if (showIntro) {
    return (
      <Suspense
        fallback={
          <div className="fixed inset-0 z-50 bg-[#05060f] flex flex-col items-center justify-center text-white">
            <div className="w-10 h-10 rounded-full border-2 border-cyan-400 border-t-transparent animate-spin mb-3" />
            <p className="font-display tracking-widest text-sm text-cyan-200">
              INITIALIZING PIXELMIND AI 3D ENGINE...
            </p>
          </div>
        }
      >
        <CinematicIntro3D onComplete={handleIntroComplete} />
      </Suspense>
    );
  }

  // Exact full-bleed PIXELMIND AI 3D Animated Landing Showcase (zero sidebar / topbar clutter on arrival)
  if (activeSection === 'dashboard' && showFullLanding) {
    return (
      <PixelmindHero3D
        activeImageDataUrl={activeImage?.dataUrl ?? null}
        liveGeneratedPrompt={activeAnalysis?.detailedPrompt ?? null}
        isAnalyzing={isAnalyzing}
        animationsEnabled={settings.animationsEnabled}
        onStartCreating={() => setShowFullLanding(false)}
        onUploadFiles={async (files) => {
          await handleFilesSelected(files);
          setShowFullLanding(false);
        }}
        onSelectFeature={(section) => {
          setShowFullLanding(false);
          setActiveSection(section);
        }}
      />
    );
  }

  return (
    <div
      className={`min-h-screen flex ${
        settings.theme === 'dark' ? 'bg-[#040712]' : 'bg-[#eef2f9]'
      } text-slate-900 dark:text-slate-100 relative overflow-x-hidden`}
    >
      {/* Live 3D Three.js Futuristic AI Laboratory & Central AI Core */}
      <Suspense fallback={null}>
        <StudioLab3D
          activeSection={activeSection}
          quality={effectiveQuality}
          animationsEnabled={settings.animationsEnabled}
          particlesEnabled={settings.backgroundParticles}
          theme={settings.theme}
          activeImageDataUrl={activeImage?.dataUrl ?? null}
          isAnalyzing={isAnalyzing}
          onSelectStation={setActiveSection}
          onHoverStation={setHoveredLabStation}
        />
      </Suspense>

      {/* Left Sidebar Navigation */}
      <StudioSidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        historyCount={libraryItems.length}
        favoritesCount={favoritesCount}
        projectsCount={projects.length}
      />

      {/* Right Shell: Top Bar + Scrollable Studio Main Canvas */}
      <div className="flex-1 flex flex-col min-w-0 relative z-10 bg-transparent">
        <StudioTopBar
          activeSection={activeSection}
          onSelectSection={setActiveSection}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
          theme={settings.theme}
          onToggleTheme={() =>
            handleUpdateSettings({
              ...settings,
              theme: settings.theme === 'dark' ? 'light' : 'dark',
            })
          }
          providers={providers}
          libraryItems={libraryItems}
          onLoadLibraryItem={handleLoadLibraryItem}
          notifications={notifications}
          onMarkNotificationsRead={() =>
            setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
          }
          effectiveQuality={effectiveQuality}
          onPreviewIntro={isDevMode ? handleDevPreviewIntro : undefined}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1480px] w-full mx-auto pb-24">
          {activeSection === 'dashboard' && (
            <DashboardHome
              onSelectSection={setActiveSection}
              onOpenShowcase={() => setShowFullLanding(true)}
              providers={providers}
              recentItems={libraryItems}
              onLoadItem={handleLoadLibraryItem}
              favoritesCount={favoritesCount}
              projectsCount={projects.length}
              hoveredStation={hoveredLabStation}
              effectiveQuality={effectiveQuality}
              imageQueue={imageQueue}
              activeImage={activeImage}
              onSelectImage={(id) => {
                setActiveImageId(id);
                setAnalysisError(null);
              }}
              onFilesSelected={handleFilesSelected}
              onRemoveImage={handleRemoveImage}
              activeAnalysis={activeAnalysis}
              onUpdateAnalysis={handleUpdateAnalysis}
              focusMode={focusMode}
              onFocusModeChange={setFocusMode}
              isAnalyzing={isAnalyzing}
              isEnhancing={isEnhancing}
              analysisStage={analysisStage}
              analysisPhase={analysisPhase}
              analysisError={analysisError}
              uploadError={uploadError}
              isFavorite={isActiveFavorite}
              onToggleFavorite={handleToggleActiveFavorite}
              onAnalyzeImage={() => activeImage && runAnalysisForImage(activeImage, false)}
              onEnhancePrompt={handleEnhanceActivePrompt}
              onSendToImageGen={(prompt, negative) => {
                setImageGenSeedPrompt(prompt);
                setImageGenSeedNegative(negative);
                setActiveSection('image-generator');
              }}
              animationsEnabled={settings.animationsEnabled}
            />
          )}

          {activeSection === 'image-to-prompt' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <div className="xl:col-span-5">
                <Image3DPreview
                  queue={imageQueue}
                  activeImageId={activeImage?.id ?? null}
                  onSelectImage={(id) => {
                    setActiveImageId(id);
                    setAnalysisError(null);
                  }}
                  onFilesSelected={handleFilesSelected}
                  onRemoveImage={handleRemoveImage}
                  isAnalyzing={isAnalyzing}
                  analysisStage={analysisStage}
                  uploadError={uploadError}
                  animationsEnabled={settings.animationsEnabled}
                />
              </div>
              <div className="xl:col-span-7">
                <PromptResultsPanel
                  hasImage={Boolean(activeImage)}
                  fileName={activeImage?.fileName || 'No image selected'}
                  focusMode={focusMode}
                  onFocusModeChange={setFocusMode}
                  options={promptOptions}
                  onOptionsChange={setPromptOptions}
                  analysis={activeAnalysis}
                  onAnalysisChange={handleUpdateAnalysis}
                  isAnalyzing={isAnalyzing}
                  isEnhancing={isEnhancing}
                  analysisStage={analysisStage}
                  analysisPhase={analysisPhase}
                  analysisError={analysisError}
                  isFavorite={isActiveFavorite}
                  onToggleFavorite={handleToggleActiveFavorite}
                  onGenerate={() => activeImage && runAnalysisForImage(activeImage, false)}
                  onRegenerate={() => activeImage && runAnalysisForImage(activeImage, true)}
                  onEnhancePrompt={handleEnhanceActivePrompt}
                  onClearWorkspace={handleClearWorkspace}
                  onSendToImageGen={(prompt, negative) => {
                    setImageGenSeedPrompt(prompt);
                    setImageGenSeedNegative(negative);
                    setActiveSection('image-generator');
                  }}
                />
              </div>
            </div>
          )}

          {activeSection === 'image-generator' && (
            <Suspense fallback={<LazyFallback label="Loading AI Image Generator..." />}>
              <ImageGeneratorPanel
                providers={providers}
                initialPrompt={imageGenSeedPrompt}
                initialNegative={imageGenSeedNegative}
                onSaveToLibrary={handleSaveToLibrary}
                onUseAsVideoReference={(dataUrl, mimeType, name, prompt) => {
                  setVideoSeedReference({ dataUrl, mimeType, name, prompt });
                  setActiveSection('video-generator');
                }}
              />
            </Suspense>
          )}

          {activeSection === 'storyboard-studio' && (
            <Suspense fallback={<LazyFallback label="Loading AI Storyboard Studio..." />}>
              <StoryboardStudioPanel
                defaultLanguage={settings.language}
                onSaveToLibrary={handleSaveToLibrary}
                onSendToVideoStudio={(prod) => {
                  setVideoSeedProduction(prod);
                  setActiveSection('video-generator');
                }}
              />
            </Suspense>
          )}

          {activeSection === 'video-generator' && (
            <Suspense fallback={<LazyFallback label="Loading AI Video Studio..." />}>
              <VideoGeneratorPanel
                onSaveToLibrary={handleSaveToLibrary}
                seedProduction={videoSeedProduction}
                seedReferenceImage={videoSeedReference}
                onOpenStoryboardStudio={() => setActiveSection('storyboard-studio')}
                onOpenInEditor={(prod) => {
                  setEditorSeedProduction(prod);
                  setActiveSection('video-editor');
                }}
              />
            </Suspense>
          )}

          {activeSection === 'video-editor' && (
            <Suspense fallback={<LazyFallback label="Loading Video Editing Studio..." />}>
              <VideoEditorPanel
                initialProduction={editorSeedProduction}
                onSaveToLibrary={handleSaveToLibrary}
              />
            </Suspense>
          )}

          {activeSection === 'image-editor' && (
            <Suspense fallback={<LazyFallback label="Loading Interactive Canvas Editor..." />}>
              <ImageEditorPanel
                key="editor"
                initialMode="editor"
                onSaveToLibrary={handleSaveToLibrary}
              />
            </Suspense>
          )}

          {activeSection === 'background-remover' && (
            <Suspense fallback={<LazyFallback label="Loading Background Remover..." />}>
              <ImageEditorPanel
                key="background-remover"
                initialMode="background-remover"
                onSaveToLibrary={handleSaveToLibrary}
              />
            </Suspense>
          )}

          {activeSection === 'prompt-enhancer' && (
            <Suspense fallback={<LazyFallback label="Loading Prompt Engineering Studio..." />}>
              <PromptStudioPanel
                defaultLanguage={settings.language}
                onSaveToLibrary={handleSaveToLibrary}
                onSendToImageGen={(prompt, negative) => {
                  setImageGenSeedPrompt(prompt);
                  setImageGenSeedNegative(negative);
                  setActiveSection('image-generator');
                }}
              />
            </Suspense>
          )}

          {activeSection === 'ai-assistant' && (
            <AIAssistantPanel
              currentAnalysis={activeAnalysis}
              currentFileName={activeImage?.fileName || 'Workspace'}
              activeSection={activeSection}
              onApplyPrompt={handleApplyAssistantPrompt}
            />
          )}

          {(activeSection === 'media-library' ||
            activeSection === 'projects' ||
            activeSection === 'history' ||
            activeSection === 'favorites') && (
            <LibraryPanel
              mode={activeSection}
              items={libraryItems}
              projects={projects}
              onLoadItem={handleLoadLibraryItem}
              onUseImageForVideo={handleUseLibraryImageForVideo}
              onToggleFavorite={handleToggleFavorite}
              onDeleteItem={handleDeleteLibraryItem}
              onClearHistory={handleClearAllHistory}
              onAssignProject={handleAssignProject}
              onCreateProject={handleCreateProject}
              onDeleteProject={handleDeleteProject}
              onGoToWorkspace={() => setActiveSection('image-generator')}
            />
          )}

          {activeSection === 'settings' && (
            <Suspense fallback={<LazyFallback label="Loading Studio Settings..." />}>
              <SettingsPanel
                settings={settings}
                onUpdateSettings={handleUpdateSettings}
                providers={providers}
                onRefreshProviders={refreshProviders}
                onClearAllHistory={handleClearAllHistory}
                onReplayIntro={handleDevPreviewIntro}
              />
            </Suspense>
          )}
        </main>
      </div>

      {/* Persistent Floating AI Assistant Launcher */}
      <FloatingAssistant
        activeSection={activeSection}
        currentAnalysis={activeAnalysis}
        onApplyPrompt={handleApplyAssistantPrompt}
        onOpenFullView={() => setActiveSection('ai-assistant')}
      />
    </div>
  );
}
