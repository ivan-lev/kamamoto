import { useEffect } from 'react';
import { PATHS } from '@/variables/variables';
import './OpeningScreen.scss';

interface Props {
	setIsFirstRender: React.Dispatch<React.SetStateAction<boolean>>;
}

export default function OpeningScreen({ setIsFirstRender }: Props) {
	useEffect(() => {
		document.body.style.overflow = 'hidden';
		setTimeout(() => {
			document.body.style.overflow = 'revert';
			setIsFirstRender(false);
		}, 4000);
	}, [setIsFirstRender]);

	return (
		<section className="opening-screen">
			<div className="opening-screen__content">
				<img className="opening-screen__img" src={ `${PATHS.STATIC_URL}/files/kamamoto-logo.svg` } alt="Логотип" fetchPriority="high" loading="eager" />
			</div>
		</section>
	);
}
