import { useState, useMemo } from 'react';
import { getRankedActionItems } from '../../utils/actionRanking.js';
import './SmartActionCenter.css';


export default function SmartActionCenter({
  tasks = [],
  allEvents = [],
  onToggleComplete,
  onEditTask,
  onNavigate
}) {
  const [showExpanded, setShowExpanded] = useState(false);
  const [filterPriority, setFilterPriority] = useState('All');

  const rankedItems = useMemo(() => {
    return getRankedActionItems(tasks, allEvents);
  }, [tasks, allEvents]);

  const filteredRankedItems = useMemo(() => {
    if (filterPriority === 'High') {
      return rankedItems.filter(item => item.priority === 'High');
    }
    return rankedItems;
  }, [rankedItems, filterPriority]);

  const queueStats = useMemo(() => {
    let overdue = 0;
    let today = 0;
    let highAttention = 0;

    rankedItems.forEach(item => {
      if (item.diffDays !== null && item.diffDays < 0) overdue++;
      else if (item.diffDays === 0) today++;
      else if (item.diffDays === 1 || item.diffDays === 2) highAttention++;
    });

    return { overdue, today, highAttention, total: rankedItems.length };
  }, [rankedItems]);

  const VISIBLE_LIMIT = showExpanded ? 10 : 5;
  const visibleItems = filteredRankedItems.slice(0, VISIBLE_LIMIT);

  return (
    <section className="smart-action-center-card" aria-label="Smart Action Center">
      
      <div className="action-center-header">
        <div className="action-center-title-group">
          <div className="action-title-row">
            <span className="action-center-badge">🎯 Priority Queue</span>
            <h2 className="action-center-title">Smart Action Center</h2>
          </div>
          <p className="action-center-subtitle">
            Ranked by urgency, deadline proximity, and priority to help you focus on what matters most.
          </p>
        </div>

        
        <div className="action-center-stats-bar">
          {queueStats.overdue > 0 && (
            <span className="action-stat-chip chip-overdue" title="Overdue incomplete items">
              ⚠️ {queueStats.overdue} Overdue
            </span>
          )}
          {queueStats.today > 0 && (
            <span className="action-stat-chip chip-today" title="Due today">
              🔥 {queueStats.today} Today
            </span>
          )}
          {queueStats.highAttention > 0 && (
            <span className="action-stat-chip chip-soon" title="Due in 1-2 days">
              ⚡ {queueStats.highAttention} Next 48h
            </span>
          )}
          <span className="action-stat-chip chip-total">
            {rankedItems.length} Total Actions
          </span>
        </div>
      </div>

      
      <div className="action-center-filter-row">
        <div className="action-filter-chips">
          <button
            type="button"
            className={`action-filter-btn ${filterPriority === 'All' ? 'active' : ''}`}
            onClick={() => setFilterPriority('All')}
          >
            All Actions ({rankedItems.length})
          </button>
          <button
            type="button"
            className={`action-filter-btn ${filterPriority === 'High' ? 'active' : ''}`}
            onClick={() => setFilterPriority('High')}
          >
            High Priority Only ({rankedItems.filter(i => i.priority === 'High').length})
          </button>
        </div>

        <span className="action-showing-text">
          Showing top {Math.min(visibleItems.length, VISIBLE_LIMIT)} of {filteredRankedItems.length}
        </span>
      </div>

      
      {visibleItems.length > 0 ? (
        <div className="action-center-list">
          {visibleItems.map((item, index) => {
            const rank = index + 1;
            const isTopRank = rank === 1;

            return (
              <article
                key={item.id}
                className={`action-item-card ${isTopRank ? 'is-top-rank' : ''} ${item.score.urgencyTier}`}
              >
                
                <div className="action-item-left">
                  <div
                    className={`action-rank-badge ${isTopRank ? 'top-rank-badge' : ''}`}
                    title={`Rank #${rank} — Urgency Score: ${item.score.totalScore}`}
                  >
                    #{rank}
                  </div>

                  {item.isTask && onToggleComplete && (
                    <button
                      type="button"
                      className="btn-action-complete"
                      onClick={() => onToggleComplete(item.sourceId)}
                      title="Mark task as complete"
                      aria-label={`Mark task ${item.title} as complete`}
                    >
                      <span className="complete-checkbox" />
                    </button>
                  )}
                </div>

                
                <div className="action-item-main">
                  <div className="action-badges-row">
                    <span className={`task-badge module-badge module-${item.module.toLowerCase()}`}>
                      {item.module}
                    </span>
                    <span className={`action-urgency-pill ${item.score.badgeClass}`}>
                      {item.score.urgencyLabel}
                    </span>
                    <span className={`task-badge priority-${item.priority.toLowerCase()}`}>
                      {item.priority}
                    </span>
                  </div>

                  <h3 className="action-item-title">{item.title}</h3>

                  <div className="action-item-meta">
                    <span className="action-meta-date">
                      📅 {item.formattedDate} {item.time ? `• ${item.time}` : ''}
                    </span>
                    {item.metaDetails && (
                      <span className="action-meta-detail">• {item.metaDetails}</span>
                    )}
                  </div>
                </div>

                
                <div className="action-item-actions">
                  {item.isTask ? (
                    <div className="action-buttons-group">
                      {onEditTask && (
                        <button
                          type="button"
                          className="btn-secondary btn-action-edit"
                          onClick={() => onEditTask(item.taskRef)}
                          title="Edit this task"
                        >
                          ✏️ Edit
                        </button>
                      )}
                      {onToggleComplete && (
                        <button
                          type="button"
                          className="btn-action-done"
                          onClick={() => onToggleComplete(item.sourceId)}
                          title="Mark task complete"
                        >
                          ✓ Done
                        </button>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="btn-secondary btn-action-open"
                      onClick={() => onNavigate && onNavigate(item.route)}
                    >
                      {item.actionLabel || `Open ${item.module}`} →
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="action-center-empty">
          <div className="action-empty-icon">🎉</div>
          <h4 className="action-empty-title">All caught up!</h4>
          <p className="action-empty-desc">
            {filterPriority === 'High'
              ? 'No high-priority actions requiring immediate attention right now.'
              : 'There are no overdue items, pending deadlines, or outstanding tasks right now.'}
          </p>
        </div>
      )}

      
      {filteredRankedItems.length > 5 && (
        <div className="action-center-footer">
          <button
            type="button"
            className="btn-action-toggle-expand"
            onClick={() => setShowExpanded(prev => !prev)}
          >
            {showExpanded
              ? 'Show Top 5 Only ↑'
              : `Show Next 5 Actions (Top 10 of ${filteredRankedItems.length}) ↓`}
          </button>
        </div>
      )}
    </section>
  );
}
