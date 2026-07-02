import 'dart:io' show Platform;

String runtimeVersion() => Platform.version.split(' ').first;
