export type SearchItemType = 'article' | 'term' | 'organisation';

export interface SearchItem {
	title: string;
	link: string;
	snippet: string;
	thumbnail: string;
	// article — стили керамики и мастера, term — глоссарий, organisation — выставки и сообщества
	type: SearchItemType;
}

export interface SearchResponse {
	items: SearchItem[];
	query: string;
}
