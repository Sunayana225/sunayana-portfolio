import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowUpDown, Search, X } from 'lucide-react';
import type { Project } from '@/types';
import { portfolioCategories, type PortfolioCategoryId } from '@/lib/projectCategories';
import { ProjectCard } from './ProjectCard';
import { CategoryFilter } from './CategoryFilter';

type SortOrder = 'newest' | 'oldest';

interface PortfolioGridProps {
  projects: Project[];
}

/**
 * Professional portfolio grid with category filtering, search, and sort
 * Responsive: 3 columns desktop, 2 tablet, 1 mobile
 */
export function PortfolioGrid({ projects }: PortfolioGridProps) {
  const [activeCategory, setActiveCategory] = useState<PortfolioCategoryId>('all');
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredAndSortedProjects = useMemo(() => {
    let result = activeCategory === 'all'
      ? [...projects]
      : projects.filter((p) => p.category === activeCategory);

    // Search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      result = result.filter((p) =>
        p.title.toLowerCase().includes(query) ||
        p.description.toLowerCase().includes(query) ||
        (p.techStack && p.techStack.toLowerCase().includes(query)) ||
        (p.projectType && p.projectType.toLowerCase().includes(query))
      );
    }

    // Sort by year
    result.sort((a, b) => {
      const dateA = a.createdAt ? Date.parse(a.createdAt) : Date.parse(`${a.year}-01-01`);
      const dateB = b.createdAt ? Date.parse(b.createdAt) : Date.parse(`${b.year}-01-01`);

      if (isNaN(dateA) || isNaN(dateB)) {
        // fallback to numeric year compare if parsing fails
        const yearA = parseInt(a.year, 10) || 0;
        const yearB = parseInt(b.year, 10) || 0;
        return sortOrder === 'newest' ? yearB - yearA : yearA - yearB;
      }

      return sortOrder === 'newest' ? dateB - dateA : dateA - dateB;
    });

    return result;
  }, [projects, activeCategory, sortOrder, searchQuery]);

  const toggleSort = () => {
    setSortOrder((prev) => (prev === 'newest' ? 'oldest' : 'newest'));
  };

  return (
    <div className="space-y-8">
      <CategoryFilter
        categories={portfolioCategories}
        activeCategory={activeCategory}
        onCategoryChange={setActiveCategory}
      />

      {/* Search & Sort Toolbar */}
      <div className="mx-auto flex max-w-6xl flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        {/* Search Bar */}
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            id="project-search"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search projects by name, tech, or keyword..."
            aria-label="Search projects"
            className="w-full rounded-sm border border-border bg-card/30 py-2.5 pl-10 pr-10 text-sm font-light tracking-wide text-foreground placeholder:text-muted-foreground/60 transition-colors focus:border-foreground/40 focus:outline-none focus:ring-1 focus:ring-foreground/20"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
              aria-label="Clear search"
            >
              <X className="size-4" />
            </button>
          )}
        </div>

        {/* Sort Toggle */}
        <motion.button
          type="button"
          onClick={toggleSort}
          className="inline-flex items-center gap-2 rounded-sm border border-border px-4 py-2.5 text-sm font-light tracking-wide text-foreground transition-colors hover:bg-accent self-start sm:self-auto"
          whileTap={{ scale: 0.97 }}
          aria-label={`Sort projects: currently ${sortOrder === 'newest' ? 'newest first' : 'oldest first'}`}
        >
          <ArrowUpDown className="size-4" />
          <span>{sortOrder === 'newest' ? 'Newest First' : 'Oldest First'}</span>
        </motion.button>
      </div>

      {/* Results count */}
      {(searchQuery || activeCategory !== 'all') && (
        <motion.p
          className="mx-auto max-w-6xl text-sm font-light tracking-wide text-muted-foreground"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3 }}
        >
          {filteredAndSortedProjects.length} project{filteredAndSortedProjects.length !== 1 ? 's' : ''} found
          {searchQuery && <span> for "<span className="text-foreground">{searchQuery}</span>"</span>}
        </motion.p>
      )}

      <motion.div
        layout
        className="mx-auto grid max-w-6xl grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3"
      >
        <AnimatePresence mode="popLayout">
          {filteredAndSortedProjects.map((project, index) => (
            <motion.div
              key={project.id}
              layout
              className="h-full"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              transition={{ 
                duration: 0.5,
                delay: index * 0.05,
                layout: { duration: 0.4 }
              }}
            >
              <ProjectCard
                project={project}
                showCategory={true}
                index={index}
                headingLevel="h2"
              />
            </motion.div>
          ))}
        </AnimatePresence>
      </motion.div>

      {filteredAndSortedProjects.length === 0 && (
        <div className="text-center py-16 text-muted-foreground font-light space-y-3">
          <p>No projects found{searchQuery ? ` matching "${searchQuery}"` : ' in this category'}.</p>
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="text-sm text-foreground/70 hover:text-foreground underline underline-offset-4 transition-colors"
            >
              Clear search
            </button>
          )}
        </div>
      )}
    </div>
  );
}
