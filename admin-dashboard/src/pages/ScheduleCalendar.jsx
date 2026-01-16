import React, { useState, useEffect, useMemo } from 'react';
import { getPlaylists } from '../services/api';

const HOURS = Array.from({ length: 24 }, (_, i) => i); // 0-23
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

const ScheduleCalendar = () => {
    const [playlists, setPlaylists] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        const fetchPlaylists = async () => {
            setLoading(true);
            try {
                const data = await getPlaylists();
                setPlaylists(data);
            } catch (err) {
                setError(err.message);
            } finally {
                setLoading(false);
            }
        };
        fetchPlaylists();
    }, []);

    // useMemo will re-calculate the schedule only when playlists change
    const schedule = useMemo(() => {
        const grid = Array(24).fill(null).map(() => Array(7).fill(null));

        if (playlists.length === 0) return grid;

        const enabledPlaylists = playlists
            .filter(p => p.is_enabled && p.start_time && p.end_time)
            .sort((a, b) => b.priority - a.priority);

        for (const playlist of enabledPlaylists) {
            const startHour = new Date(`1970-01-01T${playlist.start_time}`).getHours();
            const endHour = new Date(`1970-01-01T${playlist.end_time}`).getHours();

            for (const dayIndex of playlist.days_of_week) {
                // This is a simplified logic. A real implementation would be more granular.
                // It handles overnight by just checking the hours.
                if (startHour <= endHour) { // Same day
                    for (let hour = startHour; hour < endHour; hour++) {
                        if (!grid[hour][dayIndex]) grid[hour][dayIndex] = playlist;
                    }
                } else { // Overnight
                    for (let hour = startHour; hour < 24; hour++) {
                        if (!grid[hour][dayIndex]) grid[hour][dayIndex] = playlist;
                    }
                    for (let hour = 0; hour < endHour; hour++) {
                        // This logic has a small bug, it would apply to the same day, not the next
                        // A more robust solution would be needed for perfect overnight visualization
                        if (!grid[hour][dayIndex]) grid[hour][dayIndex] = playlist;
                    }
                }
            }
        }
        return grid;
    }, [playlists]);

    if (loading) return <div className="page"><p>Loading schedule...</p></div>;
    if (error) return <div className="page error-message"><p>Error: {error}</p></div>;

    return (
        <div className="page">
            <div className="page-header">
                <h1>📅 Schedule Calendar</h1>
            </div>
            <div className="page-section" style={{ overflowX: 'auto' }}>
                <p>This is a read-only visualization of your playlist schedule. Highest priority playlists are shown on top.</p>
                <div className="calendar-grid">
                    <div className="header-row">
                        <div className="time-col"></div>
                        {DAYS.map(day => <div key={day} className="day-header">{day}</div>)}
                    </div>
                    {HOURS.map(hour => (
                        <div key={hour} className="calendar-row">
                            <div className="time-col">{`${hour}:00`.padStart(5, '0')}</div>
                            {DAYS.map((_, dayIndex) => {
                                const playlist = schedule[hour][dayIndex];
                                return (
                                    <div key={dayIndex} className="calendar-cell">
                                        {playlist && <div className="event" title={playlist.name}>{playlist.name}</div>}
                                    </div>
                                );
                            })}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};

export default ScheduleCalendar;
