import type { DownloadFile, FileSection } from '@/types/file';
import { useEffect, useLayoutEffect, useState } from 'react';
import Preloader from '@/components/shared/Preloader/Preloader';
import File from '@/components/visitor/File/File';
import Seo from '@/components/visitor/Seo/Seo';
import { api } from '@/utils/api/api';
import { getErrorMessage } from '@/utils/api/api.common';
import { scrollToTop } from '@/utils/scrollToTop';
import './Files.scss';

interface Props {
	title: string;
	section: FileSection;
}

export default function Files({ title, section }: Props) {
	const [result, setResult] = useState<{ section: FileSection, files: DownloadFile[] }>();
	const [failure, setFailure] = useState<{ section: FileSection, message: string }>();
	useLayoutEffect(() => scrollToTop(), [section]);

	useEffect(() => {
		let cancelled = false;
		async function fetchFiles() {
			try {
				const files = await api.files.getFiles(section);
				if (!cancelled) {
					setResult({ section, files });
					setFailure(undefined);
				}
			}
			catch (error) {
				if (!cancelled) {
					setFailure({
						section,
						message: getErrorMessage(error),
					});
				}
			}
		}
		fetchFiles();
		return () => {
			cancelled = true;
		};
	}, [section]);

	const files = result?.section === section
		? result.files
		: undefined;
	const error = failure?.section === section
		? failure.message
		: undefined;

	return (
		<>
			<Seo title={ `Камамото: ${title.charAt(0).toLowerCase()}${title.slice(1)}` } />
			<section className="section page-top">
				<h1 className="title title--1">{ title }</h1>
			</section>
			<section className="section files">
				{ error
					? <p className="text" role="alert">{ error }</p>
					: files
						? (
							<div className="container files__list">
								{ files.map(file => <File key={ file.id } file={ file } />) }
								{ files.length === 0 && <p className="text">Файлов пока нет</p> }
							</div>
						)
						: <Preloader /> }
			</section>
		</>
	);
}
