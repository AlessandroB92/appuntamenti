const icons: Record<string, string> = {
    '👍': 'thumbs-up',
    '❤️': 'red-heart',
    '😂': 'face-with-tears-of-joy',
    '🎉': 'party-popper',
    '😮': 'face-with-open-mouth',
    '🙏': 'folded-hands',
    '😊': 'smiling-face-with-smiling-eyes',
    '👋': 'waving-hand',
    '✅': 'check-mark-button',
    '👌': 'ok-hand',
    '😍': 'smiling-face-with-heart-eyes',
    '😅': 'grinning-face-with-sweat',
    '🤔': 'thinking-face',
    '📅': 'calendar',
    '☕': 'hot-beverage',
    '🚀': 'rocket',
    '🔥': 'fire',
    '👏': 'clapping-hands',
    '✨': 'sparkles',
    '👀': 'eyes',
    '💪': 'flexed-biceps',
    '⭐': 'star',
    '💯': 'hundred-points',
    '🥰': 'smiling-face-with-hearts',
    '😉': 'winking-face',
    '😢': 'crying-face',
    '😭': 'loudly-crying-face',
    '🤣': 'rolling-on-the-floor-laughing',
    '😄': 'grinning-face-with-smiling-eyes',
    '😘': 'face-blowing-a-kiss',
    '🥳': 'partying-face',
    '🫡': 'saluting-face',
};

export const choices = Object.keys(icons);

export function Emoji({ value, size = 24 }: { value: string; size?: number }) {
    const icon = icons[value];
    return icon ? (
        <img
            draggable={false}
            src={'/chat-emoji/' + icon + '.svg'}
            width={size}
            height={size}
            className="inline-block align-middle"
            alt={value}
        />
    ) : (
        <>{value}</>
    );
}

const graphemes = new Intl.Segmenter('it', { granularity: 'grapheme' });

export function EmojiText({ text }: { text: string }) {
    if (!/\p{Extended_Pictographic}/u.test(text)) return <>{text}</>;
    const parts = Array.from(graphemes.segment(text), (item) => item.segment);
    const large = parts.length <= 3 && parts.every((p) => icons[p]);
    return (
        <>
            {parts.map((p, i) =>
                icons[p] ? (
                    <Emoji key={i} value={p} size={large ? 40 : 21} />
                ) : (
                    p
                ),
            )}
        </>
    );
}
