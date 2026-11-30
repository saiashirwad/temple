# Ambient wildlife source art

Rebuild all twelve GLBs from the repository root with `uv run --python 3.12 tools/beasts/ambient/build.py`. The geometry, skin weights and in-place animation curves are authored in this directory. The two JPEGs are original OpenAI ImageGen studies used to paint the UV islands. Each exported GLB embeds one 512 × 512 atlas.

## Photo references

The photographs informed the silhouette, markings and proportions. They are linked here for comparison.

| Species | Landmark checked | Photograph |
| --- | --- | --- |
| Indian muntjac | Arched rump, pointed pinnae, dark forehead ridge and tear gland | [Southern red muntjac](https://commons.wikimedia.org/wiki/File:Muntiacus_muntjak_50960281,_crop.jpg) |
| Small Indian civet | Long low flank, dark dorsal stripes, pointed muzzle and ringed tail | [Civet in Silchar](https://commons.wikimedia.org/wiki/File:Small_Indian_Civet,_Silchar,_Assam,_India.jpg) |
| Nilgiri langur | Dark face framed by long ochre hair, long arms and hanging tail | [N. A. Naseer’s langur](https://commons.wikimedia.org/wiki/File:Nilgiri_langur_(1)_by_N._A._Naseer.jpg) |
| Red-wattled lapwing | White ear stripe, black bib, red orbital skin and long yellow legs | [Shantanu Kuveskar’s lapwing](https://commons.wikimedia.org/wiki/File:Red-wattled_lapwing_(Vanellus_indicus)_Photograph_by_Shantanu_Kuveskar.jpg) |
| Spotted owlet | Rounded crown, white brows, yellow eyes and spotted wing coverts | [Owlet at Bokkapuram](https://commons.wikimedia.org/wiki/File:Spotted_Owlet_Bokkapuram_Nilgiris_Sep22_A7C_02968.jpg) |
| Indian flying fox | Rufous mantle, long muzzle and dark membrane stretched between digits | [Giles Laurent’s flying fox](https://commons.wikimedia.org/wiki/File:047_Indian_flying_fox_in_Keoladeo_National_Park_Photo_by_Giles_Laurent.jpg) |

## ImageGen prompts

### Head studies

Create one landscape 3:2 photographic color texture atlas of six animal heads in an exact 3 columns × 2 rows grid, each square cell edge-to-edge on middle gray background. No lettering, no margins, no dividers. Natural flat diffuse cross polarized light. Scientific photographic realism, individual fur strands and feather filaments crisp. Every head is centered, fills the cell from edge to edge, crown at 6%, chin at 90%, with its face unobscured. Top left adult female Indian red muntjac head in strict SIDE PROFILE facing right, large dark tear gland, black nose at right edge, tawny ears and dark forehead stripe. Top middle small Indian civet head in strict SIDE PROFILE facing right with pointed snout, a natural contrasting black eye mask and pale cream whiskers. Top right Nilgiri langur head facing straight at camera, somber dark primate face with alert amber eyes and golden brown radiating mane. Bottom left red-wattled lapwing head in SIDE PROFILE facing right incl full narrow red bill with black tip, red orbital ring, glossy dark crown, white ear stripe and black bib. Bottom middle spotted owlet head facing straight at camera, fawn and white-speckled facial disc, curved white eyebrows, small golden eyes, hooked bill. Bottom right Indian flying fox head in SIDE PROFILE facing right, dark chestnut fur, large dark eye, rusty nape, tall pointed ears, foxlike muzzle. Frame heads only, not bodies. Anatomically accurate wildlife studio macro photography.

### Coat studies

Make a single 3:2 landscape texture atlas for wildlife game skins. Exact three columns, two rows, six square edge-to-edge photographic macro swatches, absolutely no gaps, text, backgrounds, limbs, faces, outlines, illustrations or extraneous objects. An orthographic photograph under neutral soft overcast light of each coat at the side of a live animal. Each cell is filled only by hair or feathers. Along each swatch the spine is the top edge, belly is the bottom edge, head direction to right. Top left: dark earthy russet Indian muntjac short coat, rich warm umber along top, restrained warm chestnut mid-flank, faded beige ventrally. Top middle: small Indian civet natural wild coat on full lateral flank, short grizzled tawny-grey guard hairs, several LONG THIN BLACK longitudinal stripes horizontally at very top and irregular small black spots in longitudinal rows below, pale belly. Top right: Nilgiri langur's glossy dark charcoal-black monkey fur, dense silky longer overlapping hair falling diagonally downward. Bottom left: folded wing plumage of red-wattled lapwing, buff olive brown scalloped coverts, subtle burgundy and bronze iridescence and overlapping black primary tips at left. Bottom middle: spotted owlet folded wing plumage, natural soft brown feathers with many small paired cream white speckles and small pale bands. Bottom right: Indian flying fox closeup of dark warm-brown leathery bat wing membrane stretched out flat; organic fine wrinkles, subtle branching veins, gentle but almost black color variation. High detail, naturalistic, color albedo only, NO glossy highlights.
