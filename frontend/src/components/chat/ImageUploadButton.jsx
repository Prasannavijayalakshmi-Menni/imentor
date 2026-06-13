// frontend/src/components/chat/ImageUploadButton.jsx
import React, { useRef, useState } from 'react';
import { ImagePlus, X, Loader2, Lightbulb, HelpCircle, BookOpen, MessageCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api.js';
import Animate from '../core/Animate.jsx';

const ACCEPTED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const MAX_SIZE_MB = 10;

const IMAGE_ACTIONS = [
    { id: 'explain', label: 'Explain Image', Icon: Lightbulb, desc: 'Get a full academic explanation' },
    { id: 'quiz',    label: 'Quiz Me',       Icon: HelpCircle, desc: 'Generate quiz questions' },
    { id: 'notes',  label: 'Make Notes',    Icon: BookOpen,   desc: 'Create study notes' },
    { id: 'ask',    label: 'Ask Question',  Icon: MessageCircle, desc: 'Ask anything about it' },
];

export default function ImageUploadButton({ imageContext, onImageContext, onClearImage, disabled }) {
    const inputRef = useRef(null);
    const [isUploading, setIsUploading] = useState(false);
    const [showActions, setShowActions] = useState(false);
    const [previewUrl, setPreviewUrl] = useState(null);
    const [selectedFile, setSelectedFile] = useState(null);

    const handleFileSelect = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        if (!ACCEPTED_TYPES.includes(file.type)) {
            toast.error('Only JPG, PNG, JPEG, WEBP images are supported.');
            return;
        }
        if (file.size > MAX_SIZE_MB * 1024 * 1024) {
            toast.error(`Image must be under ${MAX_SIZE_MB}MB.`);
            return;
        }

        const url = URL.createObjectURL(file);
        setPreviewUrl(url);
        setSelectedFile(file);
        setShowActions(true);
        e.target.value = '';
    };

    const handleActionSelect = async (action) => {
        if (!selectedFile) return;
        setShowActions(false);
        setIsUploading(true);

        try {
            const data = await api.uploadImage(selectedFile, action);
            onImageContext({ ...data.imageContext, action });
            toast.success('Image analyzed! You can now send your message.');
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to analyze image.');
            handleClear();
        } finally {
            setIsUploading(false);
        }
    };

    const handleClear = () => {
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        setPreviewUrl(null);
        setSelectedFile(null);
        setShowActions(false);
        onClearImage();
    };

    const isActive = !!imageContext?.hasImage;

    return (
        <div className="relative flex-shrink-0">
            <input
                ref={inputRef}
                type="file"
                accept={ACCEPTED_TYPES.join(',')}
                className="hidden"
                onChange={handleFileSelect}
                disabled={disabled || isUploading}
            />

            {/* Image preview strip */}
            {(previewUrl || isActive) && (
                <div className="absolute bottom-full left-0 mb-2 z-20">
                    <Animate animation="scale-in">
                        <div
                            style={{
                                background: 'var(--vs-panel)',
                                border: '1px solid var(--vs-border-hi)',
                                borderRadius: '6px',
                                padding: '8px',
                                boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
                                minWidth: '200px',
                            }}
                        >
                            {/* Preview image */}
                            {previewUrl && (
                                <div className="relative mb-2">
                                    <img
                                        src={previewUrl}
                                        alt="Preview"
                                        style={{
                                            width: '100%',
                                            maxHeight: '120px',
                                            objectFit: 'cover',
                                            borderRadius: '4px',
                                            border: '1px solid var(--vs-border)',
                                        }}
                                    />
                                    <button
                                        onClick={handleClear}
                                        style={{
                                            position: 'absolute', top: '4px', right: '4px',
                                            background: 'rgba(0,0,0,0.7)', border: 'none',
                                            borderRadius: '50%', padding: '2px', cursor: 'pointer',
                                            color: 'white', display: 'flex', alignItems: 'center',
                                        }}
                                        title="Remove image"
                                    >
                                        <X size={12} />
                                    </button>
                                </div>
                            )}

                            {/* Action selector */}
                            {showActions && !isUploading && (
                                <div>
                                    <p style={{ color: 'var(--vs-text-lo)', fontSize: '0.65rem', marginBottom: '4px', fontWeight: 500 }}>
                                        WHAT DO YOU WANT TO DO?
                                    </p>
                                    {IMAGE_ACTIONS.map(({ id, label, Icon, desc }) => (
                                        <button
                                            key={id}
                                            onClick={() => handleActionSelect(id)}
                                            className="w-full text-left flex items-center gap-2 px-2 py-1.5 text-xs"
                                            style={{
                                                borderRadius: '3px',
                                                background: 'transparent',
                                                border: 'none',
                                                color: 'var(--vs-text-lo)',
                                                cursor: 'pointer',
                                                transition: 'background 0.1s, color 0.1s',
                                            }}
                                            onMouseEnter={e => { e.currentTarget.style.background = 'var(--vs-hover)'; e.currentTarget.style.color = 'var(--vs-text)'; }}
                                            onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--vs-text-lo)'; }}
                                        >
                                            <Icon size={12} />
                                            <div>
                                                <div style={{ fontWeight: 500, lineHeight: 1.2 }}>{label}</div>
                                                <div style={{ fontSize: '0.6rem', color: 'var(--vs-text-dim)', marginTop: '1px' }}>{desc}</div>
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            )}

                            {/* Uploading state */}
                            {isUploading && (
                                <div className="flex items-center gap-2 px-1 py-1" style={{ color: 'var(--vs-text-lo)', fontSize: '0.7rem' }}>
                                    <Loader2 size={12} className="animate-spin" />
                                    Analyzing image...
                                </div>
                            )}

                            {/* Active image context badge */}
                            {isActive && !showActions && !isUploading && (
                                <div className="flex items-center justify-between">
                                    <span style={{ color: 'var(--vs-text-lo)', fontSize: '0.65rem' }}>
                                        ✓ Image ready — action: <strong>{imageContext.action}</strong>
                                    </span>
                                    <button
                                        onClick={handleClear}
                                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--vs-text-dim)', padding: '2px' }}
                                        title="Remove image"
                                    >
                                        <X size={11} />
                                    </button>
                                </div>
                            )}
                        </div>
                    </Animate>
                </div>
            )}

            {/* Trigger button */}
            <button
                onClick={() => {
                    if (isActive) {
                        setShowActions(false);
                        if (previewUrl) setShowActions(prev => !prev);
                        else inputRef.current?.click();
                    } else {
                        inputRef.current?.click();
                    }
                }}
                disabled={disabled || isUploading}
                title={isActive ? `Image attached (${imageContext.action})` : 'Upload image'}
                aria-label="Upload image"
                style={{
                    padding: '5px',
                    borderRadius: '3px',
                    background: isActive ? 'var(--vs-active)' : 'transparent',
                    border: isActive ? '1px solid var(--vs-border-hi)' : '1px solid transparent',
                    color: isActive ? 'var(--vs-text)' : isUploading ? 'var(--vs-accent)' : 'var(--vs-text-dim)',
                    cursor: (disabled || isUploading) ? 'not-allowed' : 'pointer',
                    opacity: disabled ? 0.4 : 1,
                    transition: 'color 0.15s, background 0.15s',
                    position: 'relative',
                }}
                onMouseEnter={e => { if (!isActive && !disabled) e.currentTarget.style.color = 'var(--vs-text-lo)'; }}
                onMouseLeave={e => { if (!isActive) e.currentTarget.style.color = isUploading ? 'var(--vs-accent)' : 'var(--vs-text-dim)'; }}
            >
                {isUploading
                    ? <Loader2 size={15} className="animate-spin" />
                    : <ImagePlus size={15} />
                }
                {isActive && (
                    <span
                        style={{
                            position: 'absolute', top: '-3px', right: '-3px',
                            width: '8px', height: '8px',
                            background: '#22c55e', borderRadius: '50%',
                            border: '1px solid var(--vs-panel)',
                        }}
                    />
                )}
            </button>
        </div>
    );
}
