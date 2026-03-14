export type Session = {
  id: string;
  name: string;
  created_at: string;
  tab_count: number;
};

export type Category = {
  id: string;
  session_id: string;
  name: string;
};

export type Bookmark = {
  id: string;
  category_id: string;
  url: string;
  title: string;
  favicon: string | null;
  created_at: string;
};

export type SessionWithCategories = Session & {
  categories: (Category & { bookmarks: Bookmark[] })[];
};

export type SearchResult = {
  id: string;
  url: string;
  title: string;
  favicon: string | null;
  created_at: string;
  categories: {
    id: string;
    name: string;
    sessions: {
      id: string;
      name: string;
      created_at: string;
    };
  };
};
