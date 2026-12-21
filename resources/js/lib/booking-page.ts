import type { CSSProperties } from 'react';

export type Question = { question: string; answer: string };
export type BookingPage = {
    color?: string;
    logo?: string | null;
    description?: string | null;
    faq?: Question[];
    notice_hours?: number;
};
export const defaultColor = '#087668';

export function bookingTheme(color = defaultColor) {
    // Keep white labels readable even with a light brand colour.
    const rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
    const linear = (n: number) =>
        n <= 10 ? n / 3294.6 : ((n / 255 + 0.055) / 1.055) ** 2.4;
    while (
        0.2126 * linear(rgb[0]) +
            0.7152 * linear(rgb[1]) +
            0.0722 * linear(rgb[2]) >
        0.183
    ) {
        rgb.forEach((value, i) => {
            rgb[i] = Math.floor(value * 0.95);
        });
    }
    return {
        '--brand': color,
        '--ink': 'rgb(' + rgb.join(' ') + ')',
    } as CSSProperties;
}

export function standardQuestions(): Question[] {
    const questions = [
        {
            question: 'Posso prenotare senza un account?',
            answer: 'Sì. Dopo aver scelto l’orario, ti bastano nome, cognome, email e numero di telefono.',
        },
        {
            question: 'Come funziona “Primo disponibile”?',
            answer: 'Vedi insieme gli orari liberi di tutti gli operatori che offrono il servizio. Scegli tu l’orario e alla conferma vedrai il nome dell’operatore assegnato.',
        },
        {
            question: 'Come faccio a sapere se la prenotazione è confermata?',
            answer: 'Dopo aver premuto “Conferma prenotazione”, attendi la schermata “Appuntamento confermato”. Troverai il riepilogo con data, orario, sede e operatore.',
        },
    ];
    questions.push({
        question: 'Come posso spostare o annullare un appuntamento?',
        answer: 'Apri “Gestisci prenotazione” nell’email di conferma. Entro il termine indicato puoi scegliere un nuovo orario o confermare l’annullamento senza creare un account. Dopo la scadenza contatta la sede.',
    });
    return questions;
}
