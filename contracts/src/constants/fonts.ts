/**
 * The fonts a business may pick for its portal (old Payback's `FONT_OPTIONS`).
 * Choosing one stores its `family` and `url` on the business theme; the portal
 * then loads the stylesheet from Google Fonts.
 */
export interface IFontOption {
  name: string;
  family: string;
  url: string;
}

export const FONT_OPTIONS: IFontOption[] = [
  {
    name: "Poppins",
    family: "Poppins",
    url: "https://fonts.googleapis.com/css2?family=Poppins:ital,wght@0,100;0,200;0,300;0,400;0,500;0,600;0,700;0,800;0,900;1,100;1,200;1,300;1,400;1,500;1,600;1,700;1,800;1,900&display=swap",
  },
  {
    name: "Inter",
    family: "Inter",
    url: "https://fonts.googleapis.com/css2?family=Inter:ital,opsz,wght@0,14..32,100..900;1,14..32,100..900&display=swap",
  },
  {
    name: "Geist",
    family: "Geist",
    url: "https://fonts.googleapis.com/css2?family=Geist:wght@100..900&display=swap",
  },
  {
    name: "Ubuntu",
    family: "Ubuntu",
    url: "https://fonts.googleapis.com/css2?family=Ubuntu:ital,wght@0,300;0,400;0,500;0,700;1,300;1,400;1,500;1,700&display=swap",
  },
  {
    name: "Roboto",
    family: "Roboto",
    url: "https://fonts.googleapis.com/css2?family=Roboto:ital,wght@0,100;0,300;0,400;0,500;0,700;0,900;1,100;1,300;1,400;1,500;1,700;1,900&display=swap",
  },
  {
    name: "Open Sans",
    family: "Open Sans",
    url: "https://fonts.googleapis.com/css2?family=Open+Sans:ital,wght@0,300;0,400;0,500;0,600;0,700;0,800;1,300;1,400;1,500;1,600;1,700;1,800&display=swap",
  },
  {
    name: "Lato",
    family: "Lato",
    url: "https://fonts.googleapis.com/css2?family=Lato:ital,wght@0,100;0,300;0,400;0,700;0,900;1,100;1,300;1,400;1,700;1,900&display=swap",
  },
  {
    name: "Montserrat",
    family: "Montserrat",
    url: "https://fonts.googleapis.com/css2?family=Montserrat:ital,wght@0,100;0,200;0,300;0,400;0,500;0,600;0,700;0,800;0,900;1,100;1,200;1,300;1,400;1,500;1,600;1,700;1,800;1,900&display=swap",
  },
];
