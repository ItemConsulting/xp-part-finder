package no.item.partfinder;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Supplier;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import com.google.common.io.ByteSource;

import com.enonic.xp.app.ApplicationKey;
import com.enonic.xp.descriptor.DescriptorKey;
import com.enonic.xp.i18n.LocaleService;
import com.enonic.xp.i18n.MessageBundle;
import com.enonic.xp.icon.Icon;
import com.enonic.xp.page.PageDescriptorService;
import com.enonic.xp.region.ComponentDescriptor;
import com.enonic.xp.region.LayoutDescriptorService;
import com.enonic.xp.region.PartDescriptor;
import com.enonic.xp.region.PartDescriptorService;
import com.enonic.xp.resource.Resource;
import com.enonic.xp.resource.ResourceKey;
import com.enonic.xp.resource.ResourceService;
import com.enonic.xp.schema.content.CmsFormFragmentService;
import com.enonic.xp.schema.content.ContentType;
import com.enonic.xp.schema.content.ContentTypeName;
import com.enonic.xp.schema.content.ContentTypeService;
import com.enonic.xp.schema.content.GetContentTypeParams;
import com.enonic.xp.schema.formfragment.FormFragmentDescriptor;
import com.enonic.xp.schema.formfragment.FormFragmentName;
import com.enonic.xp.script.bean.BeanContext;
import com.enonic.xp.script.bean.ScriptBean;

/**
 * Localized titles and icons of the components and content types in other applications, which the JavaScript
 * libraries of XP do not give access to. Works the same way as Content Studio (LocaleMessageResolver,
 * PartDescriptorResource, ContentTypeIconResolver and ColorableIcon in app-contentstudio).
 */
public final class ComponentSchemaBean
    implements ScriptBean
{
    private static final Pattern PAINT =
        Pattern.compile( "(?:fill|stroke|stop-color|flood-color|lighting-color|color)\\s*[=:]\\s*[\"']?\\s*([^\"';)]+)" );

    private static final Set<String> NEUTRAL_PAINTS = Set.of( "none", "currentcolor", "inherit", "transparent" );

    /**
     * The file extensions and media types of the icons of components, in the order they are looked for
     */
    private static final List<Map.Entry<String, String>> COMPONENT_ICON_FILES =
        List.of( Map.entry( "svg", "image/svg+xml" ), Map.entry( "png", "image/png" ) );

    private Supplier<LocaleService> localeService;

    private Supplier<PartDescriptorService> partDescriptorService;

    private Supplier<ContentTypeService> contentTypeService;

    private Supplier<CmsFormFragmentService> formFragmentService;

    private Supplier<LayoutDescriptorService> layoutDescriptorService;

    private Supplier<PageDescriptorService> pageDescriptorService;

    private Supplier<ResourceService> resourceService;

    @Override
    public void initialize( final BeanContext context )
    {
        this.localeService = context.getService( LocaleService.class );
        this.partDescriptorService = context.getService( PartDescriptorService.class );
        this.contentTypeService = context.getService( ContentTypeService.class );
        this.formFragmentService = context.getService( CmsFormFragmentService.class );
        this.layoutDescriptorService = context.getService( LayoutDescriptorService.class );
        this.pageDescriptorService = context.getService( PageDescriptorService.class );
        this.resourceService = context.getService( ResourceService.class );
    }

    /**
     * Returns a localizer for the phrases of an application, in the language of the request that the application
     * supports best, like Content Studio does.
     *
     * @param applicationKey key of the application with the phrases
     * @param acceptLanguage value of the "Accept-Language" header of the request, or null
     */
    public Localizer getLocalizer( final String applicationKey, final String acceptLanguage )
    {
        final ApplicationKey appKey = ApplicationKey.from( applicationKey );
        final LocaleService service = this.localeService.get();
        final Locale locale = service.getSupportedLocale( parseLocales( acceptLanguage ), appKey );

        return new Localizer( service.getBundle( appKey, locale ) );
    }

    /**
     * Returns the hash and "colorable" flag of the icons of the parts in an application that have an icon, by part key
     */
    public Map<String, Map<String, Object>> getPartIcons( final String applicationKey )
    {
        final Map<String, Map<String, Object>> result = new LinkedHashMap<>();

        for ( final PartDescriptor descriptor : this.partDescriptorService.get().getByApplication( ApplicationKey.from( applicationKey ) ) )
        {
            final Icon icon = descriptor.getIcon();

            if ( hasData( icon ) )
            {
                result.put( descriptor.getKey().toString(), toIconInfo( icon ) );
            }
        }

        return result;
    }

    /**
     * Returns the hash and "colorable" flag of the icons of the layouts or pages in an application that have an icon, by
     * component key. XP does not read the icons of layouts and pages (unlike parts), so they are read from the directory
     * of the component: an SVG or PNG file with the name of the component, e.g. "layouts/two-column/two-column.svg".
     *
     * @param type "LAYOUT" or "PAGE"
     */
    public Map<String, Map<String, Object>> getComponentIcons( final String applicationKey, final String type )
    {
        final Map<String, Map<String, Object>> result = new LinkedHashMap<>();

        for ( final ComponentDescriptor descriptor : listComponents( ApplicationKey.from( applicationKey ), type ) )
        {
            final Icon icon = readComponentIcon( descriptor );

            if ( hasData( icon ) )
            {
                result.put( descriptor.getKey().toString(), toIconInfo( icon ) );
            }
        }

        return result;
    }

    /**
     * Returns the icon of a layout or page (see {@link #getComponentIcons}), or null if it has none
     *
     * @param type "LAYOUT" or "PAGE"
     */
    public SchemaIcon getComponentIcon( final String type, final String componentKey )
    {
        final ComponentDescriptor descriptor = getComponent( DescriptorKey.from( componentKey ), type );
        final Icon icon = descriptor != null ? readComponentIcon( descriptor ) : null;

        return hasData( icon ) ? new SchemaIcon( icon.getMimeType(), ByteSource.wrap( icon.toByteArray() ) ) : null;
    }

    private Iterable<? extends ComponentDescriptor> listComponents( final ApplicationKey applicationKey, final String type )
    {
        return switch ( type )
        {
            case "LAYOUT" -> this.layoutDescriptorService.get().getByApplication( applicationKey );
            case "PAGE" -> this.pageDescriptorService.get().getByApplication( applicationKey );
            default -> throw new IllegalArgumentException( "Not a layout or page: " + type );
        };
    }

    private ComponentDescriptor getComponent( final DescriptorKey key, final String type )
    {
        return switch ( type )
        {
            case "LAYOUT" -> this.layoutDescriptorService.get().getByKey( key );
            case "PAGE" -> this.pageDescriptorService.get().getByKey( key );
            default -> throw new IllegalArgumentException( "Not a layout or page: " + type );
        };
    }

    /**
     * Reads the icon in the directory of a component, with the same name as the component, like XP does for parts
     */
    private Icon readComponentIcon( final ComponentDescriptor descriptor )
    {
        final ResourceKey componentPath = descriptor.getComponentPath();

        return COMPONENT_ICON_FILES.stream()
            .map( file -> readIcon( componentPath.resolve( descriptor.getName() + "." + file.getKey() ), file.getValue() ) )
            .filter( Objects::nonNull )
            .findFirst()
            .orElse( null );
    }

    private Icon readIcon( final ResourceKey key, final String mimeType )
    {
        final Resource resource = this.resourceService.get().getResource( key );

        return resource != null && resource.exists() ? Icon.from( resource.readBytes(), mimeType, Instant.EPOCH ) : null;
    }

    /**
     * Returns the icon of a part, or null if it has none
     */
    public SchemaIcon getPartIcon( final String partKey )
    {
        final PartDescriptor descriptor = this.partDescriptorService.get().getByKey( DescriptorKey.from( partKey ) );
        final Icon icon = descriptor != null ? descriptor.getIcon() : null;

        return hasData( icon ) ? new SchemaIcon( icon.getMimeType(), ByteSource.wrap( icon.toByteArray() ) ) : null;
    }

    /**
     * Returns the localized title of a content type, and the hash and "colorable" flag of its icon (its own, or the
     * one of the closest super type), or null if the content type does not exist
     *
     * @param contentTypeName name of the content type, e.g. "portal:page-template"
     * @param acceptLanguage value of the "Accept-Language" header of the request, or null
     */
    public Map<String, Object> getContentType( final String contentTypeName, final String acceptLanguage )
    {
        final ContentType contentType = findContentType( ContentTypeName.from( contentTypeName ) );
        if ( contentType == null )
        {
            return null;
        }

        final Localizer localizer = getLocalizer( contentType.getName().getApplicationKey().toString(), acceptLanguage );
        final Icon icon = resolveContentTypeIcon( contentType );
        final Map<String, Object> result = new LinkedHashMap<>();

        result.put( "title", localizer.localize( contentType.getTitleI18nKey(), contentType.getTitle() ) );
        if ( hasData( icon ) )
        {
            result.put( "iconHash", hash( icon ) );
            result.put( "iconColorable", isColorable( icon ) );
        }

        return result;
    }

    /**
     * Returns the icon of a content type (its own, or the one of the closest super type), or null if it has none
     */
    public SchemaIcon getContentTypeIcon( final String contentTypeName )
    {
        final ContentType contentType = findContentType( ContentTypeName.from( contentTypeName ) );
        final Icon icon = contentType != null ? resolveContentTypeIcon( contentType ) : null;

        return hasData( icon ) ? new SchemaIcon( icon.getMimeType(), ByteSource.wrap( icon.toByteArray() ) ) : null;
    }

    /**
     * Returns the hash and "colorable" flag of the icon of a form fragment, or null if it does not exist or has no icon.
     * The blocks of the blocks library have a form fragment with the same name, which can have an icon.
     *
     * @param formFragmentName name of the form fragment, e.g. "my.app:blocks-map"
     */
    public Map<String, Object> getFormFragmentIconInfo( final String formFragmentName )
    {
        final Icon icon = findFormFragmentIcon( formFragmentName );

        return hasData( icon ) ? toIconInfo( icon ) : null;
    }

    /**
     * Returns the icon of a form fragment, or null if it does not exist or has no icon
     */
    public SchemaIcon getFormFragmentIcon( final String formFragmentName )
    {
        final Icon icon = findFormFragmentIcon( formFragmentName );

        return hasData( icon ) ? new SchemaIcon( icon.getMimeType(), ByteSource.wrap( icon.toByteArray() ) ) : null;
    }

    private Icon findFormFragmentIcon( final String formFragmentName )
    {
        final FormFragmentDescriptor formFragment =
            this.formFragmentService.get().getByName( FormFragmentName.from( formFragmentName ) );

        return formFragment != null ? formFragment.getIcon() : null;
    }

    private static Map<String, Object> toIconInfo( final Icon icon )
    {
        return Map.of( "hash", hash( icon ), "colorable", isColorable( icon ) );
    }

    private Icon resolveContentTypeIcon( final ContentType contentType )
    {
        ContentType current = contentType;
        while ( current != null && current.getIcon() == null && current.hasSuperType() )
        {
            current = findContentType( current.getSuperType() );
        }
        return current != null ? current.getIcon() : null;
    }

    private ContentType findContentType( final ContentTypeName name )
    {
        return this.contentTypeService.get().getByName( GetContentTypeParams.from( name ) );
    }

    private static List<Locale> parseLocales( final String acceptLanguage )
    {
        try
        {
            return acceptLanguage == null || acceptLanguage.isBlank()
                ? List.of()
                : Locale.LanguageRange.parse( acceptLanguage )
                    .stream()
                    .map( Locale.LanguageRange::getRange )
                    .filter( range -> !range.contains( "*" ) )
                    .map( Locale::forLanguageTag )
                    .toList();
        }
        catch ( final IllegalArgumentException e )
        {
            return List.of();
        }
    }

    private static boolean hasData( final Icon icon )
    {
        return icon != null && icon.getSize() > 0;
    }

    private static String hash( final Icon icon )
    {
        try
        {
            return HexFormat.of().formatHex( MessageDigest.getInstance( "MD5" ).digest( icon.toByteArray() ) );
        }
        catch ( final NoSuchAlgorithmException e )
        {
            throw new IllegalStateException( e );
        }
    }

    /**
     * An SVG that only paints with "currentColor" can take the color of the text, like in Content Studio
     */
    private static boolean isColorable( final Icon icon )
    {
        if ( !"image/svg+xml".equals( icon.getMimeType() ) )
        {
            return false;
        }

        final String svg = new String( icon.toByteArray(), StandardCharsets.UTF_8 ).toLowerCase( Locale.ROOT );
        if ( !svg.contains( "currentcolor" ) )
        {
            return false;
        }

        final Matcher matcher = PAINT.matcher( svg );
        while ( matcher.find() )
        {
            if ( !NEUTRAL_PAINTS.contains( matcher.group( 1 ).trim() ) )
            {
                return false;
            }
        }
        return true;
    }

    public static final class Localizer
    {
        private final MessageBundle bundle;

        private Localizer( final MessageBundle bundle )
        {
            this.bundle = bundle;
        }

        /**
         * Returns the phrase with the key, or the default value if the key is empty or has no phrase
         */
        public String localize( final String key, final String defaultValue )
        {
            if ( bundle == null || key == null || key.isBlank() )
            {
                return defaultValue;
            }

            try
            {
                final String value = bundle.localize( key );
                return value != null ? value : defaultValue;
            }
            catch ( final IllegalArgumentException e )
            {
                final String message = bundle.getMessage( key );
                return message != null ? message : defaultValue;
            }
        }
    }

    public record SchemaIcon(String mimeType, ByteSource data)
    {
    }
}
